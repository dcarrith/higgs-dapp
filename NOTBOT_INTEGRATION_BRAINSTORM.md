# 🧠 NOTBOT_INTEGRATION_BRAINSTORM.md - Zero-Knowledge Identity & AI Safety Moderation Framework

This document outlines the refined architectural blueprint for integrating **not.bot** (`did:julia` protocol) and an **Automated AI Moderation Agent Pipeline ("Quarky Aegis Safety Agent")** into the **HIGGS.GLOBAL dApp**. 

---

## 🎯 1. Clarifying not.bot Credential Issuance vs. External Institutions

`not.bot` itself does **not** act as an academic or medical university issuing specialist degrees. Instead, `not.bot` provides two core identity primitives anchored on the **Chia Blockchain**:

1. **Proof of Personhood (`IsHuman`)**: Validated via a one-time NFC passport scan in the `not.bot app`.
2. **Zero-Knowledge Age Verification (`AgeOver18` / `AgeOver21`)**: Selective disclosure of threshold age claims without revealing birthdates or legal names.

For specialist credentials (e.g. academic degrees, institutional affiliations, or scientific DAO voting badges), `not.bot` provides the **`did:julia` W3C Verifiable Credential schema and delegation chain framework**. External accredited issuers (universities, research institutes, DAOs) issue signed credentials directly to the user's `did:julia` DID.

---

## 🛡️ 2. Comprehensive Multi-Category Content Gating

Age-gating is **not limited to adult/sexual content**. Social platforms must protect underaged and vulnerable users from multiple distinct categories of sensitive or dangerous content:

| Category Code | Content Description | Access Control Policy |
| :--- | :--- | :--- |
| **`general`** | Standard scientific, physics, Web3, and social content | **Public**: Accessible to all users (Guests, Minors, Adults) |
| **`mature_sexual`** | Adult artistic content, nude art, explicit themes | **Adults Only**: Requires `AgeOver18: true` via `not.bot` |
| **`violence_gore`** | Graphic depictions of physical violence, war footage, blood | **Adults Only**: Requires `AgeOver18: true` via `not.bot` |
| **`self_harm_suicide`** | Depictions, encouragement, or references to self-harm | **Restricted + Support Trigger**: Hidden from minors + crisis intervention card attached |
| **`substance_danger`** | Dangerous substance promotion or risky physical challenges | **Adults Only**: Requires `AgeOver18: true` via `not.bot` |

---

## 🤖 3. Quarky Aegis: Automated AI Moderation Agent Pipeline

To ensure that sensitive or dangerous content is **automatically detected and tagged prior to public broadcast**, HIGGS incorporates an autonomous AI Moderator agent (**"Quarky Aegis"**).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                 User Emits Boson or Attaches Media                      │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│               Quarky Aegis AI Safety Agent Analysis                     │
│         (Text NLP Classification + Vision Embedding Scan)              │
└───────┬────────────────────────────┬────────────────────────────┬───────┘
        │                            │                            │
        ▼                            ▼                            ▼
┌──────────────┐             ┌──────────────┐             ┌──────────────┐
│  Safe        │             │  Sensitive / │             │  Self-Harm   │
│  (`general`) │             │  Mature 18+  │             │  Risk Detected│
└───────┬──────┘             └───────┬──────┘             └───────┬──────┘
        │                            │                            │
        ▼                            ▼                            ▼
┌──────────────┐             ┌──────────────┐             ┌──────────────┐
│ Broadcast    │             │ Tag Store    │             │ Attach Support│
│ Publicly     │             │ `mature_18`  │             │ Card & Hide  │
└──────────────┘             └──────────────┘             └──────────────┘
```

### 3.1 Automated Classification Workflow
1. **Pre-Broadcast Evaluation**: When a user clicks **"Emit Particle"**, `Quarky Aegis` inspects the text payload and attached images using real-time text classification and vision embeddings.
2. **Automatic DataLayer Metadata Tagging**:
   - If `Quarky Aegis` detects mature themes, graphic violence, or adult imagery, it automatically sets:
     ```json
     {
       "contentRating": "mature_18",
       "safetyCategory": "violence_gore",
       "autoTaggedBy": "did:chia:quarky_aegis_moderator"
     }
     ```
3. **Self-Harm Support Trigger**:
   - If content indicates self-harm or distress, `Quarky Aegis` automatically attaches a supportive crisis assistance resource card to the particle while restricting visibility to underaged users.

---

## 🔒 4. Client-Side Protection & Founder Governance

### 4.1 Strict Client-Side Merkle Feed Filtering
The dApp frontend (`BosonFeed.jsx` / `QuantumGroups.jsx`) evaluates each item's `contentRating` and `safetyCategory`:
- Unverified users (`AgeOver18: false` / Guests) are **100% shielded** from any Boson tagged `mature_18`, `violence_gore`, or `self_harm_suicide`.
- Verified adults (`AgeOver18: true` via `not.bot`) can view mature content after confirming their content display preferences.

### 4.2 Higgs DAO Founder Oversight & Override Panel
- **False Positive / Negative Appeals**: Authors or users can appeal an AI classification.
- **Founder Authority**: Higgs Global DAO Founders/Admins can review `Quarky Aegis` logs, adjust AI safety thresholds, or override ratings directly from the Admin Dashboard.
