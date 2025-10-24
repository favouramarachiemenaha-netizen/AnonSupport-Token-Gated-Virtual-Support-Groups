# AnonSupport-Token-Gated-Virtual-Support-Groups# 🌟 AnonSupport: Token-Gated Virtual Support Groups

Welcome to AnonSupport, a Web3 platform built on the Stacks blockchain that empowers chronic illness patients to connect in secure, token-gated virtual support groups while maintaining verifiable anonymity. This solves the real-world problem of isolation and stigma faced by millions with chronic conditions, where traditional support groups often lack privacy, accessibility, or trust. By leveraging blockchain, patients can prove their eligibility (e.g., via zero-knowledge proofs or oracle-verified medical status) without revealing personal details, ensuring safe, anonymous interactions in virtual spaces.

## ✨ Features

🔒 Verifiable anonymity through privacy-preserving proofs  
🎟️ Token-gated access to specialized support groups  
👥 Create, join, and manage virtual groups for specific illnesses  
💬 On-chain encrypted messaging for group discussions  
🏆 Incentive tokens for active participation and moderation  
📊 Governance voting to maintain community standards  
🚫 Revocation mechanisms for bad actors without deanonymizing  
🌐 Integration with off-chain virtual meeting tools (e.g., via event emissions)

## 🛠 How It Works

**For Patients**  
- Verify your chronic illness status anonymously using a zero-knowledge proof or trusted oracle (e.g., submit hashed medical data off-chain).  
- Mint an anonymity token (NFT) that proves eligibility without linking to your identity.  
- Browse or create support groups for your condition.  
- Use your token to join gated groups and participate in discussions via on-chain messages.  
- Earn incentive tokens for sharing experiences or moderating, redeemable for perks like premium features.

**For Group Creators/Moderators**  
- Deploy a new group with custom rules (e.g., illness type, token requirements).  
- Set governance parameters for voting on rules or member expulsions.  
- Monitor activity anonymously and revoke access if needed, without compromising privacy.

**For Verifiers/Communities**  
- Query group details to confirm token-gated security.  
- Use verification functions to check member proofs in real-time.  
- Participate in governance to evolve the platform while preserving anonymity.

That's it! Secure, anonymous support at your fingertips, powered by blockchain.

## 📜 Smart Contracts Overview

This project involves 8 smart contracts written in Clarity, deployed on the Stacks blockchain for secure, decentralized execution. Each contract handles a specific aspect to ensure modularity, security, and scalability:

1. **VerificationContract.clar**: Manages anonymous patient verification using hashed proofs or oracle integrations. Functions include `submit-proof` (to verify status) and `check-eligibility` (to query without revealing data).  

2. **AnonymityTokenContract.clar**: An NFT contract for minting and managing anonymity tokens. Includes `mint-token` (post-verification), `transfer-token` (restricted for privacy), and `burn-token` (for revocation).  

3. **GroupManagementContract.clar**: Handles creation and administration of support groups. Key functions: `create-group` (with illness tags and gating rules), `update-group-rules`, and `dissolve-group`.  

4. **MembershipContract.clar**: Tracks group memberships via token holdings. Features `join-group` (verifies token), `leave-group`, and `list-members` (anonymized counts only).  

5. **MessagingContract.clar**: Enables on-chain, encrypted group messaging. Includes `post-message` (hashed content), `read-messages` (decrypted by members), and `delete-message` (moderator-only).  

6. **GovernanceContract.clar**: Facilitates token-based voting for group decisions. Functions like `propose-vote` (e.g., rule changes), `cast-vote`, and `execute-proposal`.  

7. **IncentiveContract.clar**: A fungible token contract for rewards. Includes `earn-reward` (for participation), `claim-reward`, and `distribute-rewards` (based on activity metrics).  

8. **AdminContract.clar**: Oversees platform-wide admin functions, such as oracle registrations or emergency pauses, with multi-sig controls for decentralization.