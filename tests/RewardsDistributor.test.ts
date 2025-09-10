import { describe, it, expect, beforeEach } from "vitest";
import { noneCV, someCV, principalCV, uintCV, tupleCV, bufferCV, stringUtf8CV, boolCV, listCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_PURCHASE = 101;
const ERR_ALREADY_CLAIMED = 102;
const ERR_INVALID_PROOF = 103;
const ERR_INVALID_AMOUNT = 104;
const ERR_INVALID_SUSTAINABILITY_SCORE = 105;
const ERR_PRODUCT_NOT_VERIFIED = 106;
const ERR_USER_NOT_REGISTERED = 107;
const ERR_INSUFFICIENT_REWARDS = 108;
const ERR_INVALID_REWARD_RATE = 110;
const ERR_DISTRIBUTION_FAILED = 112;
const ERR_MAX_CLAIMS_EXCEEDED = 113;
const ERR_INVALID_CURRENCY = 114;
const ERR_INVALID_LOCATION = 115;
const ERR_INVALID_MIN_AMOUNT = 117;
const ERR_INVALID_MAX_REWARD = 118;
const ERR_INVALID_UPDATE_PARAM = 120;
const BASE_REWARD_RATE = 10;
const MAX_CLAIMS_PER_USER = 50;
const MIN_PURCHASE_AMOUNT = 100;
const MAX_REWARD_PER_PURCHASE = 10000;

interface Claim {
  user: string;
  productHash: Uint8Array;
  purchaseAmount: number;
  sustainabilityScore: number;
  timestamp: number;
  rewardAmount: number;
  status: boolean;
  currency: string;
  location: string;
}

interface RewardUpdate {
  updateRewardRate: number;
  updateMinAmount: number;
  updateTimestamp: number;
  updater: string;
}

type Result<T> = { ok: true; value: T } | { ok: false; value: number };

class MockTrait {
  calls: Array<{ method: string; args: any[]; result: any }> = [];
}

class RewardsDistributorMock {
  state: {
    rewardPool: number;
    oraclePrincipal: string | null;
    nextClaimId: number;
    maxClaims: number;
    distributionFee: number;
    authorityContract: string | null;
    claims: Map<number, Claim>;
    claimsByUser: Map<string, number[]>;
    claimedPurchases: Map<string, boolean>;
    rewardUpdates: Map<number, RewardUpdate>;
  } = {
    rewardPool: 1000000,
    oraclePrincipal: null,
    nextClaimId: 0,
    maxClaims: 10000,
    distributionFee: 50,
    authorityContract: null,
    claims: new Map(),
    claimsByUser: new Map(),
    claimedPurchases: new Map(),
    rewardUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];
  productVerifier: MockTrait = new MockTrait();
  ecoToken: MockTrait = new MockTrait();
  userRegistry: MockTrait = new MockTrait();

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      rewardPool: 1000000,
      oraclePrincipal: null,
      nextClaimId: 0,
      maxClaims: 10000,
      distributionFee: 50,
      authorityContract: null,
      claims: new Map(),
      claimsByUser: new Map(),
      claimedPurchases: new Map(),
      rewardUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
    this.productVerifier = new MockTrait();
    this.ecoToken = new MockTrait();
    this.userRegistry = new MockTrait();
  }

  getClaim(id: number): Claim | null {
    return this.state.claims.get(id) || null;
  }

  getClaimUpdates(id: number): RewardUpdate | null {
    return this.state.rewardUpdates.get(id) || null;
  }

  isPurchaseClaimed(proof: Uint8Array): boolean {
    return this.state.claimedPurchases.get(proof.toString()) || false;
  }

  getUserClaims(user: string): number[] {
    return this.state.claimsByUser.get(user) || [];
  }

  calculateReward(amount: number, score: number): number {
    return Math.floor((amount * score * BASE_REWARD_RATE) / 1000);
  }

  setOraclePrincipal(oracle: string): Result<boolean> {
    if (oracle === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    if (this.state.oraclePrincipal !== null) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    this.state.oraclePrincipal = oracle;
    return { ok: true, value: true };
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxClaims(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (!this.state.authorityContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.maxClaims = newMax;
    return { ok: true, value: true };
  }

  setDistributionFee(newFee: number): Result<boolean> {
    if (newFee < 0) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (!this.state.authorityContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.distributionFee = newFee;
    return { ok: true, value: true };
  }

  claimReward(
    proof: Uint8Array,
    purchaseAmount: number,
    currency: string,
    location: string
  ): Result<number> {
    if (this.state.nextClaimId >= this.state.maxClaims) return { ok: false, value: ERR_MAX_CLAIMS_EXCEEDED };
    if (proof.length !== 32) return { ok: false, value: ERR_INVALID_PROOF };
    if (purchaseAmount < MIN_PURCHASE_AMOUNT || purchaseAmount > 1000000) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (!["STX", "USD", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (this.isPurchaseClaimed(proof)) return { ok: false, value: ERR_ALREADY_CLAIMED };
    if (!this.state.authorityContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    const userClaims = this.getUserClaims(this.caller);
    if (userClaims.length >= MAX_CLAIMS_PER_USER) return { ok: false, value: ERR_MAX_CLAIMS_EXCEEDED };

    this.userRegistry.calls.push({ method: "is-registered", args: [this.caller], result: { ok: true, value: true } });
    if (!this.userRegistry.calls[this.userRegistry.calls.length - 1].result.value) return { ok: false, value: ERR_USER_NOT_REGISTERED };

    this.productVerifier.calls.push({ method: "get-product-details", args: [proof], result: { ok: true, value: { sustainabilityScore: 80, verified: true } } });
    const productDetails = this.productVerifier.calls[this.productVerifier.calls.length - 1].result.value;
    if (!productDetails.verified) return { ok: false, value: ERR_PRODUCT_NOT_VERIFIED };
    const score = productDetails.sustainabilityScore;
    if (score < 1 || score > 100) return { ok: false, value: ERR_INVALID_SUSTAINABILITY_SCORE };

    this.stxTransfers.push({ amount: this.state.distributionFee, from: this.caller, to: this.state.authorityContract });

    const reward = this.calculateReward(purchaseAmount, score);
    if (reward > MAX_REWARD_PER_PURCHASE) return { ok: false, value: ERR_INVALID_MAX_REWARD };
    if (this.state.rewardPool < reward) return { ok: false, value: ERR_INSUFFICIENT_REWARDS };

    this.ecoToken.calls.push({ method: "mint", args: [reward, this.caller], result: { ok: true, value: true } });
    if (!this.ecoToken.calls[this.ecoToken.calls.length - 1].result.value) return { ok: false, value: ERR_DISTRIBUTION_FAILED };

    this.state.rewardPool -= reward;
    const id = this.state.nextClaimId;
    const claim: Claim = {
      user: this.caller,
      productHash: proof,
      purchaseAmount,
      sustainabilityScore: score,
      timestamp: this.blockHeight,
      rewardAmount: reward,
      status: true,
      currency,
      location,
    };
    this.state.claims.set(id, claim);
    this.state.claimedPurchases.set(proof.toString(), true);
    this.state.claimsByUser.set(this.caller, [...userClaims, id]);
    this.state.nextClaimId++;
    return { ok: true, value: reward };
  }

  updateRewardParams(id: number, updateRewardRate: number, updateMinAmount: number): Result<boolean> {
    const claim = this.state.claims.get(id);
    if (!claim) return { ok: false, value: ERR_INVALID_PURCHASE };
    if (claim.user !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (updateRewardRate < 1 || updateRewardRate > 50) return { ok: false, value: ERR_INVALID_REWARD_RATE };
    if (updateMinAmount < 1) return { ok: false, value: ERR_INVALID_MIN_AMOUNT };

    this.state.claims.set(id, { ...claim, timestamp: this.blockHeight });
    this.state.rewardUpdates.set(id, {
      updateRewardRate,
      updateMinAmount,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getClaimCount(): Result<number> {
    return { ok: true, value: this.state.nextClaimId };
  }

  checkClaimExistence(proof: Uint8Array): Result<boolean> {
    return { ok: true, value: this.isPurchaseClaimed(proof) };
  }

  replenishRewardPool(amount: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.stxTransfers.push({ amount, from: this.caller, to: "contract-caller" });
    this.state.rewardPool += amount;
    return { ok: true, value: true };
  }
}

describe("RewardsDistributor", () => {
  let contract: RewardsDistributorMock;

  beforeEach(() => {
    contract = new RewardsDistributorMock();
    contract.reset();
  });

  it("claims reward successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(32).fill(1);
    const result = contract.claimReward(proof, 500, "STX", "LocationX");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(400);
    const claim = contract.getClaim(0);
    expect(claim?.purchaseAmount).toBe(500);
    expect(claim?.sustainabilityScore).toBe(80);
    expect(claim?.rewardAmount).toBe(400);
    expect(contract.state.rewardPool).toBe(1000000 - 400);
    expect(contract.stxTransfers).toEqual([{ amount: 50, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate claims", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(32).fill(1);
    contract.claimReward(proof, 500, "STX", "LocationX");
    const result = contract.claimReward(proof, 600, "USD", "LocationY");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_CLAIMED);
  });

  it("rejects invalid proof length", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(31).fill(1);
    const result = contract.claimReward(proof, 500, "STX", "LocationX");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PROOF);
  });

  it("rejects invalid amount", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(32).fill(1);
    const result = contract.claimReward(proof, 50, "STX", "LocationX");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_AMOUNT);
  });

  it("rejects without authority contract", () => {
    const proof = new Uint8Array(32).fill(1);
    const result = contract.claimReward(proof, 500, "STX", "LocationX");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects max claims exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxClaims = 0;
    const proof = new Uint8Array(32).fill(1);
    const result = contract.claimReward(proof, 500, "STX", "LocationX");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_CLAIMS_EXCEEDED);
  });

  it("updates reward params successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(32).fill(1);
    contract.claimReward(proof, 500, "STX", "LocationX");
    const result = contract.updateRewardParams(0, 20, 200);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const update = contract.getClaimUpdates(0);
    expect(update?.updateRewardRate).toBe(20);
    expect(update?.updateMinAmount).toBe(200);
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update for non-existent claim", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.updateRewardParams(99, 20, 200);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PURCHASE);
  });

  it("rejects update by non-user", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(32).fill(1);
    contract.claimReward(proof, 500, "STX", "LocationX");
    contract.caller = "ST3FAKE";
    const result = contract.updateRewardParams(0, 20, 200);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets distribution fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setDistributionFee(100);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.distributionFee).toBe(100);
  });

  it("rejects fee change without authority", () => {
    const result = contract.setDistributionFee(100);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("returns correct claim count", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof1 = new Uint8Array(32).fill(1);
    const proof2 = new Uint8Array(32).fill(2);
    contract.claimReward(proof1, 500, "STX", "LocationX");
    contract.claimReward(proof2, 600, "USD", "LocationY");
    const result = contract.getClaimCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks claim existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(32).fill(1);
    contract.claimReward(proof, 500, "STX", "LocationX");
    const result = contract.checkClaimExistence(proof);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const proof2 = new Uint8Array(32).fill(2);
    const result2 = contract.checkClaimExistence(proof2);
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("replenishes reward pool successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.replenishRewardPool(5000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.rewardPool).toBe(1000000 + 5000);
    expect(contract.stxTransfers).toEqual([{ amount: 5000, from: "ST1TEST", to: "contract-caller" }]);
  });

  it("rejects replenish without authority", () => {
    const result = contract.replenishRewardPool(5000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects invalid currency", () => {
    contract.setAuthorityContract("ST2TEST");
    const proof = new Uint8Array(32).fill(1);
    const result = contract.claimReward(proof, 500, "INVALID", "LocationX");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CURRENCY);
  });

  it("rejects insufficient rewards", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.rewardPool = 0;
    const proof = new Uint8Array(32).fill(1);
    const result = contract.claimReward(proof, 500, "STX", "LocationX");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INSUFFICIENT_REWARDS);
  });
});