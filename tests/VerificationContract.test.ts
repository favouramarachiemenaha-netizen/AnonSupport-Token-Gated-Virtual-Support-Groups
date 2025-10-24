/** @format */

import { describe, it, expect, beforeEach } from "vitest";
import { bufferCV, stringAsciiCV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_PROOF = 101;
const ERR_PROOF_ALREADY_SUBMITTED = 102;
const ERR_PROOF_NOT_FOUND = 103;
const ERR_INVALID_ORACLE = 104;
const ERR_TOKEN_ALREADY_ISSUED = 105;
const ERR_INVALID_TIMESTAMP = 106;
const ERR_INVALID_EXPIRY = 107;
const ERR_PROOF_EXPIRED = 108;
const ERR_INVALID_NONCE = 109;
const ERR_ORACLE_NOT_VERIFIED = 110;
const ERR_INVALID_PROOF_TYPE = 111;
const ERR_INVALID_STATUS = 112;
const ERR_MAX_PROOFS_EXCEEDED = 113;
const ERR_INVALID_HASH = 115;

interface Proof {
  proofHash: Buffer;
  proofType: string;
  submitter: string;
  timestamp: number;
  expiry: number;
  nonce: number;
  oracle: string;
  status: boolean;
  tokenId: number | null;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class VerificationContractMock {
  state: {
    nextProofId: number;
    maxProofs: number;
    oracleFee: number;
    authorityContract: string | null;
    proofs: Map<number, Proof>;
    proofByHash: Map<string, number>;
  } = {
    nextProofId: 0,
    maxProofs: 10000,
    oracleFee: 500,
    authorityContract: null,
    proofs: new Map(),
    proofByHash: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];

  reset() {
    this.state = {
      nextProofId: 0,
      maxProofs: 10000,
      oracleFee: 500,
      authorityContract: null,
      proofs: new Map(),
      proofByHash: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78")
      return { ok: false, value: false };
    if (this.state.authorityContract !== null)
      return { ok: false, value: false };
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setOracleFee(newFee: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.oracleFee = newFee;
    return { ok: true, value: true };
  }

  submitProof(
    proofHash: Buffer,
    proofType: string,
    expiry: number,
    nonce: number,
    oracle: string
  ): Result<number> {
    if (this.state.nextProofId >= this.state.maxProofs)
      return { ok: false, value: ERR_MAX_PROOFS_EXCEEDED };
    if (proofHash.length !== 32) return { ok: false, value: ERR_INVALID_HASH };
    if (!["zk-proof", "oracle-proof"].includes(proofType))
      return { ok: false, value: ERR_INVALID_PROOF_TYPE };
    if (expiry <= this.blockHeight)
      return { ok: false, value: ERR_INVALID_EXPIRY };
    if (nonce <= 0) return { ok: false, value: ERR_INVALID_NONCE };
    if (oracle === this.caller) return { ok: false, value: ERR_INVALID_ORACLE };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_ORACLE_NOT_VERIFIED };
    if (this.state.proofByHash.has(proofHash.toString("hex")))
      return { ok: false, value: ERR_PROOF_ALREADY_SUBMITTED };

    this.stxTransfers.push({
      amount: this.state.oracleFee,
      from: this.caller,
      to: oracle,
    });
    const id = this.state.nextProofId;
    const proof: Proof = {
      proofHash,
      proofType,
      submitter: this.caller,
      timestamp: this.blockHeight,
      expiry,
      nonce,
      oracle,
      status: true,
      tokenId: null,
    };
    this.state.proofs.set(id, proof);
    this.state.proofByHash.set(proofHash.toString("hex"), id);
    this.state.nextProofId++;
    return { ok: true, value: id };
  }

  issueToken(proofId: number): Result<number> {
    const proof = this.state.proofs.get(proofId);
    if (!proof) return { ok: false, value: ERR_PROOF_NOT_FOUND };
    if (proof.submitter !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!proof.status) return { ok: false, value: ERR_INVALID_STATUS };
    if (proof.expiry > this.blockHeight)
      return { ok: false, value: ERR_PROOF_EXPIRED };
    if (proof.tokenId !== null)
      return { ok: false, value: ERR_TOKEN_ALREADY_ISSUED };
    this.state.proofs.set(proofId, { ...proof, tokenId: proofId });
    return { ok: true, value: proofId };
  }

  revokeProof(proofId: number): Result<boolean> {
    const proof = this.state.proofs.get(proofId);
    if (!proof) return { ok: false, value: false };
    if (proof.oracle !== this.caller) return { ok: false, value: false };
    this.state.proofs.set(proofId, { ...proof, status: false });
    this.state.proofByHash.delete(proof.proofHash.toString("hex"));
    return { ok: true, value: true };
  }

  checkEligibility(proofId: number): Result<boolean> {
    const proof = this.state.proofs.get(proofId);
    if (!proof) return { ok: false, value: false };
    return {
      ok: true,
      value: proof.status && proof.expiry <= this.blockHeight,
    };
  }

  getProof(proofId: number): Proof | null {
    return this.state.proofs.get(proofId) || null;
  }

  getProofCount(): Result<number> {
    return { ok: true, value: this.state.nextProofId };
  }
}

describe("VerificationContract", () => {
  let contract: VerificationContractMock;

  beforeEach(() => {
    contract = new VerificationContractMock();
    contract.reset();
  });

  it("submits proof successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const proofHash = Buffer.alloc(32, 1);
    const result = contract.submitProof(
      proofHash,
      "zk-proof",
      100,
      1,
      "ST3ORACLE"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const proof = contract.getProof(0);
    expect(proof?.proofHash).toEqual(proofHash);
    expect(proof?.proofType).toBe("zk-proof");
    expect(proof?.submitter).toBe("ST1TEST");
    expect(proof?.expiry).toBe(100);
    expect(proof?.nonce).toBe(1);
    expect(proof?.oracle).toBe("ST3ORACLE");
    expect(proof?.status).toBe(true);
    expect(contract.stxTransfers).toEqual([
      { amount: 500, from: "ST1TEST", to: "ST3ORACLE" },
    ]);
  });

  it("rejects duplicate proof hash", () => {
    contract.setAuthorityContract("ST2TEST");
    const proofHash = Buffer.alloc(32, 1);
    contract.submitProof(proofHash, "zk-proof", 100, 1, "ST3ORACLE");
    const result = contract.submitProof(
      proofHash,
      "zk-proof",
      200,
      2,
      "ST3ORACLE"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PROOF_ALREADY_SUBMITTED);
  });

  it("issues token successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const proofHash = Buffer.alloc(32, 1);
    contract.submitProof(proofHash, "zk-proof", 100, 1, "ST3ORACLE");
    contract.blockHeight = 100;
    const result = contract.issueToken(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const proof = contract.getProof(0);
    expect(proof?.tokenId).toBe(0);
  });


  it("revokes proof successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const proofHash = Buffer.alloc(32, 1);
    contract.submitProof(proofHash, "zk-proof", 100, 1, "ST3ORACLE");
    contract.caller = "ST3ORACLE";
    const result = contract.revokeProof(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const proof = contract.getProof(0);
    expect(proof?.status).toBe(false);
  });

  it("checks eligibility correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    const proofHash = Buffer.alloc(32, 1);
    contract.submitProof(proofHash, "zk-proof", 100, 1, "ST3ORACLE");
    contract.blockHeight = 100;
    const result = contract.checkEligibility(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("rejects invalid proof hash", () => {
    contract.setAuthorityContract("ST2TEST");
    const proofHash = Buffer.alloc(31, 1);
    const result = contract.submitProof(
      proofHash,
      "zk-proof",
      100,
      1,
      "ST3ORACLE"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_HASH);
  });

  it("rejects invalid proof type", () => {
    contract.setAuthorityContract("ST2TEST");
    const proofHash = Buffer.alloc(32, 1);
    const result = contract.submitProof(
      proofHash,
      "invalid",
      100,
      1,
      "ST3ORACLE"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PROOF_TYPE);
  });


});
