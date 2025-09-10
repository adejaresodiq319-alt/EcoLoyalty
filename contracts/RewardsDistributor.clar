(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PURCHASE u101)
(define-constant ERR-ALREADY_CLAIMED u102)
(define-constant ERR-INVALID-PROOF u103)
(define-constant ERR-INVALID-AMOUNT u104)
(define-constant ERR-INVALID-SUSTAINABILITY-SCORE u105)
(define-constant ERR-PRODUCT-NOT-VERIFIED u106)
(define-constant ERR-USER-NOT-REGISTERED u107)
(define-constant ERR-INSUFFICIENT-REWARDS u108)
(define-constant ERR-INVALID-TIMESTAMP u109)
(define-constant ERR-INVALID-REWARD-RATE u110)
(define-constant ERR-INVALID-ORACLE u111)
(define-constant ERR-DISTRIBUTION-FAILED u112)
(define-constant ERR-MAX-CLAIMS-EXCEEDED u113)
(define-constant ERR-INVALID-CURRENCY u114)
(define-constant ERR-INVALID-LOCATION u115)
(define-constant ERR-INVALID-STATUS u116)
(define-constant ERR-INVALID-MIN-AMOUNT u117)
(define-constant ERR-INVALID-MAX-REWARD u118)
(define-constant ERR-REWARD-ALREADY-DISTRIBUTED u119)
(define-constant ERR-INVALID-UPDATE-PARAM u120)
(define-constant BASE-REWARD-RATE u10)
(define-constant MAX-CLAIMS-PER-USER u50)
(define-constant MIN-PURCHASE-AMOUNT u100)
(define-constant MAX-REWARD-PER-PURCHASE u10000)
(define-data-var reward-pool uint u1000000)
(define-data-var oracle-principal (optional principal) none)
(define-data-var next-claim-id uint u0)
(define-data-var max-claims uint u10000)
(define-data-var distribution-fee uint u50)
(define-data-var authority-contract (optional principal) none)
(define-map claims
  uint
  {
    user: principal,
    product-hash: (buff 32),
    purchase-amount: uint,
    sustainability-score: uint,
    timestamp: uint,
    reward-amount: uint,
    status: bool,
    currency: (string-utf8 20),
    location: (string-utf8 100)
  }
)
(define-map claims-by-user
  principal
  (list 50 uint)
)
(define-map claimed-purchases
  (buff 32)
  bool
)
(define-map reward-updates
  uint
  {
    update-reward-rate: uint,
    update-min-amount: uint,
    update-timestamp: uint,
    updater: principal
  }
)
(define-trait product-verifier-trait
  ((get-product-details ((buff 32)) (response {sustainability-score: uint, verified: bool} uint)))
)
(define-trait eco-token-trait
  ((mint (uint principal) (response bool uint)))
)
(define-trait user-registry-trait
  ((is-registered (principal) (response bool uint)))
)
(define-read-only (get-claim (id uint))
  (map-get? claims id)
)
(define-read-only (get-claim-updates (id uint))
  (map-get? reward-updates id)
)
(define-read-only (is-purchase-claimed (proof (buff 32)))
  (default-to false (map-get? claimed-purchases proof))
)
(define-read-only (get-user-claims (user principal))
  (default-to (list) (map-get? claims-by-user user))
)
(define-read-only (calculate-reward (amount uint) (score uint))
  (/ (* amount score BASE-REWARD-RATE) u1000)
)
(define-private (validate-proof (proof (buff 32)))
  (if (is-eq (len proof) u32)
      (ok true)
      (err ERR-INVALID-PROOF))
)
(define-private (validate-amount (amount uint))
  (if (and (>= amount MIN-PURCHASE-AMOUNT) (<= amount u1000000))
      (ok true)
      (err ERR-INVALID-AMOUNT))
)
(define-private (validate-sustainability-score (score uint))
  (if (and (>= score u1) (<= score u100))
      (ok true)
      (err ERR-INVALID-SUSTAINABILITY-SCORE))
)
(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)
(define-private (validate-currency (cur (string-utf8 20)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)
(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)
(define-private (validate-reward-rate (rate uint))
  (if (and (>= rate u1) (<= rate u50))
      (ok true)
      (err ERR-INVALID-REWARD-RATE))
)
(define-private (validate-min-amount (min uint))
  (if (>= min u1)
      (ok true)
      (err ERR-INVALID-MIN-AMOUNT))
)
(define-private (validate-max-reward (max uint))
  (if (>= max u1)
      (ok true)
      (err ERR-INVALID-MAX-REWARD))
)
(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)
(define-private (validate-user-registered (user principal) (registry <user-registry-trait>))
  (match (contract-call? registry is-registered user)
    success (if success (ok true) (err ERR-USER-NOT-REGISTERED))
    error (err error))
)
(define-private (validate-product-verified (product-hash (buff 32)) (verifier <product-verifier-trait>))
  (match (contract-call? verifier get-product-details product-hash)
    details (if (get verified details) (ok (get sustainability-score details)) (err ERR-PRODUCT-NOT-VERIFIED))
    error (err error))
)
(define-public (set-oracle-principal (oracle principal))
  (begin
    (try! (validate-principal oracle))
    (asserts! (is-none (var-get oracle-principal)) (err ERR-NOT-AUTHORIZED))
    (var-set oracle-principal (some oracle))
    (ok true)
  )
)
(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)
(define-public (set-max-claims (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set max-claims new-max)
    (ok true)
  )
)
(define-public (set-distribution-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set distribution-fee new-fee)
    (ok true)
  )
)
(define-public (claim-reward
  (proof (buff 32))
  (purchase-amount uint)
  (currency (string-utf8 20))
  (location (string-utf8 100))
  (verifier <product-verifier-trait>)
  (token <eco-token-trait>)
  (registry <user-registry-trait>)
)
  (let (
        (next-id (var-get next-claim-id))
        (current-max (var-get max-claims))
        (authority (var-get authority-contract))
        (user-claims (get-user-claims tx-sender))
        (score (try! (validate-product-verified proof verifier)))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-CLAIMS-EXCEEDED))
    (try! (validate-proof proof))
    (try! (validate-amount purchase-amount))
    (try! (validate-sustainability-score score))
    (try! (validate-currency currency))
    (try! (validate-location location))
    (try! (validate-user-registered tx-sender registry))
    (asserts! (not (is-purchase-claimed proof)) (err ERR-ALREADY_CLAIMED))
    (asserts! (< (len user-claims) MAX-CLAIMS-PER-USER) (err ERR-MAX-CLAIMS-EXCEEDED))
    (let ((authority-recipient (unwrap! authority (err ERR-NOT-AUTHORIZED))))
      (try! (stx-transfer? (var-get distribution-fee) tx-sender authority-recipient))
    )
    (let ((reward (calculate-reward purchase-amount score)))
      (asserts! (<= reward MAX-REWARD-PER-PURCHASE) (err ERR-INVALID-MAX-REWARD))
      (asserts! (>= (var-get reward-pool) reward) (err ERR-INSUFFICIENT-REWARDS))
      (match (contract-call? token mint reward tx-sender)
        success (begin
          (var-set reward-pool (- (var-get reward-pool) reward))
          (map-set claims next-id
            {
              user: tx-sender,
              product-hash: proof,
              purchase-amount: purchase-amount,
              sustainability-score: score,
              timestamp: block-height,
              reward-amount: reward,
              status: true,
              currency: currency,
              location: location
            }
          )
          (map-set claimed-purchases proof true)
          (map-set claims-by-user tx-sender (append user-claims next-id))
          (var-set next-claim-id (+ next-id u1))
          (print { event: "reward-claimed", id: next-id, reward: reward })
          (ok reward)
        )
        error (err ERR-DISTRIBUTION-FAILED)
      )
    )
  )
)
(define-public (update-reward-params
  (claim-id uint)
  (update-reward-rate uint)
  (update-min-amount uint)
)
  (let ((claim (map-get? claims claim-id)))
    (match claim
      c
        (begin
          (asserts! (is-eq (get user c) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-reward-rate update-reward-rate))
          (try! (validate-min-amount update-min-amount))
          (map-set claims claim-id
            (merge c { timestamp: block-height })
          )
          (map-set reward-updates claim-id
            {
              update-reward-rate: update-reward-rate,
              update-min-amount: update-min-amount,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "reward-params-updated", id: claim-id })
          (ok true)
        )
      (err ERR-INVALID-PURCHASE)
    )
  )
)
(define-public (get-claim-count)
  (ok (var-get next-claim-id))
)
(define-public (check-claim-existence (proof (buff 32)))
  (ok (is-purchase-claimed proof))
)
(define-public (replenish-reward-pool (amount uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (try! (stx-transfer? amount tx-sender contract-caller))
    (var-set reward-pool (+ (var-get reward-pool) amount))
    (ok true)
  )
)