(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PROOF u101)
(define-constant ERR-PROOF-ALREADY-SUBMITTED u102)
(define-constant ERR-PROOF-NOT-FOUND u103)
(define-constant ERR-INVALID-ORACLE u104)
(define-constant ERR-TOKEN-ALREADY-ISSUED u105)
(define-constant ERR-INVALID-TIMESTAMP u106)
(define-constant ERR-INVALID-EXPIRY u107)
(define-constant ERR-PROOF-EXPIRED u108)
(define-constant ERR-INVALID-NONCE u109)
(define-constant ERR-ORACLE-NOT-VERIFIED u110)
(define-constant ERR-INVALID-PROOF-TYPE u111)
(define-constant ERR-INVALID-STATUS u112)
(define-constant ERR-MAX-PROOFS-EXCEEDED u113)
(define-constant ERR-INVALID-TOKEN-ID u114)
(define-constant ERR-INVALID-HASH u115)

(define-data-var next-proof-id uint u0)
(define-data-var max-proofs uint u10000)
(define-data-var oracle-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map proofs
  uint
  {
    proof-hash: (buff 32),
    proof-type: (string-ascii 20),
    submitter: principal,
    timestamp: uint,
    expiry: uint,
    nonce: uint,
    oracle: principal,
    status: bool,
    token-id: (optional uint)
  }
)

(define-map proof-by-hash
  (buff 32)
  uint)

(define-read-only (get-proof (id uint))
  (map-get? proofs id)
)

(define-read-only (get-proof-id-by-hash (hash (buff 32)))
  (map-get? proof-by-hash hash)
)

(define-read-only (is-proof-submitted (hash (buff 32)))
  (is-some (map-get? proof-by-hash hash))
)

(define-private (validate-proof-hash (hash (buff 32)))
  (if (is-eq (len hash) u32)
      (ok true)
      (err ERR-INVALID-HASH))
)

(define-private (validate-proof-type (type (string-ascii 20)))
  (if (or (is-eq type "zk-proof") (is-eq type "oracle-proof"))
      (ok true)
      (err ERR-INVALID-PROOF-TYPE))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-expiry (exp uint))
  (if (> exp block-height)
      (ok true)
      (err ERR-INVALID-EXPIRY))
)

(define-private (validate-nonce (nonce uint))
  (if (> nonce u0)
      (ok true)
      (err ERR-INVALID-NONCE))
)

(define-private (validate-oracle (oracle principal))
  (if (not (is-eq oracle tx-sender))
      (ok true)
      (err ERR-INVALID-ORACLE))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-oracle-fee (new-fee uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set oracle-fee new-fee)
    (ok true)
  )
)

(define-public (set-max-proofs (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-MAX-PROOFS-EXCEEDED))
    (asserts! (is-some (var-get authority-contract)) (err ERR-ORACLE-NOT-VERIFIED))
    (var-set max-proofs new-max)
    (ok true)
  )
)

(define-public (submit-proof
  (proof-hash (buff 32))
  (proof-type (string-ascii 20))
  (expiry uint)
  (nonce uint)
  (oracle principal)
)
  (let (
        (next-id (var-get next-proof-id))
        (max-allowed (var-get max-proofs))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id max-allowed) (err ERR-MAX-PROOFS-EXCEEDED))
    (try! (validate-proof-hash proof-hash))
    (try! (validate-proof-type proof-type))
    (try! (validate-expiry expiry))
    (try! (validate-nonce nonce))
    (try! (validate-oracle oracle))
    (asserts! (is-none (map-get? proof-by-hash proof-hash)) (err ERR-PROOF-ALREADY-SUBMITTED))
    (asserts! (is-some authority) (err ERR-ORACLE-NOT-VERIFIED))
    (try! (stx-transfer? (var-get oracle-fee) tx-sender oracle))
    (map-set proofs next-id
      {
        proof-hash: proof-hash,
        proof-type: proof-type,
        submitter: tx-sender,
        timestamp: block-height,
        expiry: expiry,
        nonce: nonce,
        oracle: oracle,
        status: true,
        token-id: none
      }
    )
    (map-set proof-by-hash proof-hash next-id)
    (var-set next-proof-id (+ next-id u1))
    (print { event: "proof-submitted", id: next-id })
    (ok next-id)
  )
)

(define-public (issue-token (proof-id uint))
  (let ((proof (map-get? proofs proof-id)))
    (match proof
      p
        (begin
          (asserts! (is-eq (get submitter p) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (get status p) (err ERR-INVALID-STATUS))
          (asserts! (<= (get expiry p) block-height) (err ERR-PROOF-EXPIRED))
          (asserts! (is-none (get token-id p)) (err ERR-TOKEN-ALREADY-ISSUED))
          (map-set proofs proof-id
            (merge p { token-id: (some proof-id) })
          )
          (print { event: "token-issued", proof-id: proof-id, token-id: proof-id })
          (ok proof-id)
        )
      (err ERR-PROOF-NOT-FOUND)
    )
  )
)

(define-public (revoke-proof (proof-id uint))
  (let ((proof (map-get? proofs proof-id)))
    (match proof
      p
        (begin
          (asserts! (is-eq (get oracle p) tx-sender) (err ERR-NOT-AUTHORIZED))
          (map-set proofs proof-id
            (merge p { status: false })
          )
          (map-delete proof-by-hash (get proof-hash p))
          (print { event: "proof-revoked", id: proof-id })
          (ok true)
        )
      (err ERR-PROOF-NOT-FOUND)
    )
  )
)

(define-read-only (check-eligibility (proof-id uint))
  (let ((proof (map-get? proofs proof-id)))
    (match proof
      p
        (ok (and (get status p) (<= (get expiry p) block-height)))
      (err ERR-PROOF-NOT-FOUND)
    )
  )
)

(define-read-only (get-proof-count)
  (ok (var-get next-proof-id))
)