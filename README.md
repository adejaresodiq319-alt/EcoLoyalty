# 🌿 EcoLoyalty: Tokenized Rewards for Sustainable Shopping

Welcome to EcoLoyalty, a Web3 project that incentivizes sustainable consumption by tokenizing loyalty points for verified eco-friendly products! This solves the real-world problem of opaque supply chains and low consumer engagement in sustainability. Using the Stacks blockchain, users earn tokenized points (ECO tokens) for purchasing certified sustainable goods, which can be redeemed, traded, or staked for additional benefits. Transparency is ensured through blockchain verification, reducing greenwashing and rewarding genuine eco-efforts.

## ✨ Features

🌍 Verify product sustainability with on-chain certifications  
💎 Earn tokenized loyalty points (ECO tokens) on verified purchases  
🛒 Redeem points for discounts, exclusive products, or NFTs  
📈 Stake points to earn governance rights or bonus rewards  
🔒 Immutable purchase history for users and brands  
🤝 Brand partnerships for registering sustainable products  
📊 Analytics for tracking environmental impact  
🚫 Anti-fraud mechanisms to prevent duplicate claims  

## 🛠 How It Works

**For Consumers**  
- Register as a user and link your wallet.  
- Browse verified sustainable products from partnered brands.  
- Make a purchase off-chain (e.g., via integrated e-commerce), then submit proof (e.g., receipt hash) to claim ECO tokens.  
- Points are minted and distributed based on purchase value and sustainability score.  
- Redeem points for rewards or stake them for passive benefits.  

**For Brands**  
- Register your sustainable products with certification proofs.  
- Set reward rates for purchases.  
- Use analytics to track user engagement and impact.  

**For Verifiers/Oracles**  
- External oracles feed sustainability data (e.g., carbon footprint scores).  
- Governance voters can update system parameters.  

The project uses Clarity smart contracts on Stacks for security and scalability. It involves 8 smart contracts to handle various aspects:  

1. **UserRegistry.clar**: Manages user registrations and profiles.  
2. **ProductVerifier.clar**: Registers and verifies sustainable products with hashes and metadata.  
3. **ECOToken.clar**: SIP-10 compliant fungible token for loyalty points.  
4. **PurchaseTracker.clar**: Records purchase proofs and calculates rewards.  
5. **RewardsDistributor.clar**: Mints and distributes ECO tokens based on verified purchases.  
6. **RedemptionCenter.clar**: Handles point redemptions for rewards or discounts.  
7. **StakingPool.clar**: Allows staking ECO tokens for yields and governance.  
8. **GovernanceDAO.clar**: Enables token holders to vote on system updates and parameters.  

**Example Usage in Clarity**  
- To register a product: Call `register-product` with product hash, sustainability score, and description.  
- To claim rewards: Submit purchase proof via `claim-purchase` and receive ECO tokens.  
- To verify: Use `get-product-details` or `get-user-points` for instant checks.  

That's it! Empower sustainable shopping with blockchain transparency and rewards.