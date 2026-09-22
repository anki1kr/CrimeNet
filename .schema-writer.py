"""Write Prisma schema updates for P11 importer rebuild."""

EDGES_PRISMA = """\
// ============================================================================
// EDGES -- each mirrors a Neo4j edge type, carries timestamp + sourceReliability
// + confidenceScore, and is itself SOURCE DATA (a literal CDR/transaction/
// sighting row), not a derived graph artifact.
// ============================================================================
enum SourceReliabilityTier {
  UNVERIFIED
  LOW
  MEDIUM
  HIGH
  CORROBORATED
}

enum CallType {
  VOICE_MO
  VOICE_MT
  SMS_MO
  SMS_MT
  DATA
  OTHER
}

enum TransactionMode {
  UPI
  IMPS
  NEFT
  RTGS
  ATM
  CHEQUE
  CARD
  OTHER
}

enum TransactionDirection {
  CREDIT
  DEBIT
}

model CallRecord {
  id               String                @id @default(cuid())
  caseId           String
  case             Case                  @relation(fields: [caseId], references: [id])
  callerPhoneId    String
  callerPhone      Phone                 @relation("CallerPhone", fields: [callerPhoneId], references: [id])
  calleePhoneId    String
  calleePhone      Phone                 @relation("CalleePhone", fields: [calleePhoneId], references: [id])
  // CDR enrichment fields
  callType         CallType              @default(OTHER)
  direction        String?               // "MO" | "MT"
  targetMsisdn     String?               // E.164 of the CDR subject (target subscriber)
  imei             String?               // IMEI of target subscriber's device
  imsi             String?               // IMSI of target subscriber
  firstCellId      String?
  lastCellId       String?
  lac              String?
  roamingCircle    String?
  rawRowHash       String                // sha256 of canonical raw row -- for deduplication
  occurredAt       DateTime
  durationSeconds  Int?
  sourceEvidenceId String?
  sourceEvidence   EvidenceFile?         @relation(fields: [sourceEvidenceId], references: [id])
  reliability      SourceReliabilityTier @default(UNVERIFIED)
  confidenceScore  Float                 @default(1.0)
  createdAt        DateTime              @default(now())

  @@unique([caseId, rawRowHash])
  @@index([caseId])
  @@index([callerPhoneId])
  @@index([calleePhoneId])
  @@map("call_record")
}

model Transaction {
  id               String                @id @default(cuid())
  caseId           String
  case             Case                  @relation(fields: [caseId], references: [id])
  // For bank statements: fromAccount is the statement holder; toAccount may be null
  fromAccountId    String?
  fromAccount      BankAccount?          @relation("FromAccount", fields: [fromAccountId], references: [id])
  toAccountId      String?
  toAccount        BankAccount?          @relation("ToAccount", fields: [toAccountId], references: [id])
  amount           Decimal               @db.Decimal(14, 2)
  // Transaction enrichment fields
  mode             TransactionMode       @default(OTHER)
  direction        TransactionDirection  @default(DEBIT)
  referenceNo      String?               // UTR / RRN / NEFT ref
  narration        String?
  balanceAfter     Decimal?              @db.Decimal(14, 2)
  currency         String                @default("INR")
  counterpartyRaw  String?               // unresolved counterparty name/VPA
  rawRowHash       String                // sha256 of canonical raw row
  occurredAt       DateTime
  sourceEvidenceId String?
  sourceEvidence   EvidenceFile?         @relation(fields: [sourceEvidenceId], references: [id])
  reliability      SourceReliabilityTier @default(UNVERIFIED)
  confidenceScore  Float                 @default(1.0)
  createdAt        DateTime              @default(now())

  @@unique([caseId, rawRowHash])
  @@index([caseId])
  @@index([fromAccountId])
  @@index([toAccountId])
  @@map("transaction")
}

// Two persons observed together (at a location, in a time window) -- the
// source signal, distinct from FamilyOrAssociate which is a claimed
// relationship independent of any single sighting.
model CoOccurrence {
  id               String                @id @default(cuid())
  caseId           String
  case             Case                  @relation(fields: [caseId], references: [id])
  personAId        String
  personA          Person                @relation("CoOccurrencePersonA", fields: [personAId], references: [id])
  personBId        String
  personB          Person                @relation("CoOccurrencePersonB", fields: [personBId], references: [id])
  locationId       String?
  location         Location?             @relation(fields: [locationId], references: [id])
  occurredAt       DateTime
  sourceEvidenceId String?
  sourceEvidence   EvidenceFile?         @relation(fields: [sourceEvidenceId], references: [id])
  reliability      SourceReliabilityTier @default(UNVERIFIED)
  confidenceScore  Float                 @default(1.0)
  createdAt        DateTime              @default(now())

  @@index([caseId])
  @@index([personAId])
  @@index([personBId])
  @@map("co_occurrence")
}

enum AssociationType {
  FAMILY
  ASSOCIATE
  KNOWN_CRIMINAL_LINK
}

// A claimed/confirmed relationship between two persons -- independent of any
// single sighting (unlike CoOccurrence).
model FamilyOrAssociate {
  id               String                @id @default(cuid())
  personAId        String
  personA          Person                @relation("AssociatePersonA", fields: [personAId], references: [id])
  personBId        String
  personB          Person                @relation("AssociatePersonB", fields: [personBId], references: [id])
  associationType  AssociationType
  sourceEvidenceId String?
  sourceEvidence   EvidenceFile?         @relation(fields: [sourceEvidenceId], references: [id])
  reliability      SourceReliabilityTier @default(UNVERIFIED)
  confidenceScore  Float                 @default(1.0)
  createdAt        DateTime              @default(now())

  @@unique([personAId, personBId, associationType])
  @@index([personAId])
  @@index([personBId])
  @@map("family_or_associate")
}

enum OwnedAssetType {
  PHONE
  VEHICLE
  BANK_ACCOUNT
}

// Ownership is its own edge (not a hard FK on Phone/Vehicle/BankAccount)
// because it is a *claim* requiring the same confirm/reject flow as any
// other entity-resolution candidate.
model Ownership {
  id               String                @id @default(cuid())
  personId         String
  person           Person                @relation(fields: [personId], references: [id])
  assetType        OwnedAssetType
  phoneId          String?
  phone            Phone?                @relation(fields: [phoneId], references: [id])
  vehicleId        String?
  vehicle          Vehicle?              @relation(fields: [vehicleId], references: [id])
  bankAccountId    String?
  bankAccount      BankAccount?          @relation(fields: [bankAccountId], references: [id])
  sourceEvidenceId String?
  sourceEvidence   EvidenceFile?         @relation(fields: [sourceEvidenceId], references: [id])
  reliability      SourceReliabilityTier @default(UNVERIFIED)
  confidenceScore  Float                 @default(1.0)
  confirmed        Boolean               @default(false)
  createdAt        DateTime              @default(now())

  @@unique([personId, assetType, phoneId, vehicleId, bankAccountId])
  @@index([personId])
  @@index([phoneId])
  @@index([vehicleId])
  @@index([bankAccountId])
  @@map("ownership")
}

// A person physically placed at a location at a time (surveillance-derived),
// distinct from CoOccurrence which is person-to-person.
model PhysicalProximity {
  id               String                @id @default(cuid())
  personId         String
  locationId       String
  location         Location              @relation(fields: [locationId], references: [id])
  observedAt       DateTime
  sourceEvidenceId String?
  sourceEvidence   EvidenceFile?         @relation(fields: [sourceEvidenceId], references: [id])
  reliability      SourceReliabilityTier @default(UNVERIFIED)
  confidenceScore  Float                 @default(1.0)
  createdAt        DateTime              @default(now())

  @@index([personId])
  @@index([locationId])
  @@map("physical_proximity")
}
"""

ENTITIES_PRISMA = """\
// ============================================================================
// CORE ENTITIES (graph nodes' relational source)
// Kept deliberately "flat" -- no direct FK to each other. Any relationship
// between two of these is an explicit, confidence-scored edge below.
// ============================================================================
enum PersonStatus {
  IDENTIFIED
  UNIDENTIFIED
}

enum IdentitySource {
  CONFIRMED   // investigator-confirmed identity
  FIR_INFERRED // named only via NER on a linked FIR narrative
  MANUAL      // named manually by an investigator with no face match
}

model Person {
  id             String          @id @default(cuid())
  fullName       String?
  aliases        String[]        @default([])
  dateOfBirth    DateTime?
  gender         String?
  status         PersonStatus    @default(UNIDENTIFIED)
  identitySource IdentitySource?
  photoR2Key     String?         // representative thumbnail, R2 object key
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  caseLinks                    PersonCase[]
  faceEmbeddings               FaceEmbedding[]
  ownershipClaims              Ownership[]
  coOccurrencesAsA             CoOccurrence[]              @relation("CoOccurrencePersonA")
  coOccurrencesAsB             CoOccurrence[]              @relation("CoOccurrencePersonB")
  associationsAsA              FamilyOrAssociate[]         @relation("AssociatePersonA")
  associationsAsB              FamilyOrAssociate[]         @relation("AssociatePersonB")
  resolutionCandidatesAs       EntityResolutionCandidate[] @relation("CandidatePerson")
  resolutionCandidatesAsSource EntityResolutionCandidate[] @relation("SourcePerson")

  @@index([status])
  @@map("person")
}

// Phone.number stores E.164 only.
// IMEI/IMSI history is tracked in PhoneDeviceHistory -- never overwrite.
model Phone {
  id        String   @id @default(cuid())
  number    String   @unique  // E.164 or "SENDER:<alphanum>" for SMS senders
  carrier   String?
  createdAt DateTime @default(now())

  callsAsCaller   CallRecord[]        @relation("CallerPhone")
  callsAsCallee   CallRecord[]        @relation("CalleePhone")
  ownershipClaims Ownership[]
  deviceHistory   PhoneDeviceHistory[]

  @@map("phone")
}

// IMEI / IMSI history per phone number. firstSeen/lastSeen updated on each import.
model PhoneDeviceHistory {
  id        String   @id @default(cuid())
  phoneId   String
  phone     Phone    @relation(fields: [phoneId], references: [id])
  imei      String
  imsi      String?
  firstSeen DateTime
  lastSeen  DateTime
  source    String   // evidenceFileId or "manual"
  createdAt DateTime @default(now())

  @@unique([phoneId, imei])
  @@index([phoneId])
  @@map("phone_device_history")
}

// Cell tower lookup table. Populated by CDR import when cell IDs are present.
model CellTower {
  id        String   @id @default(cuid())
  cellId    String
  lac       String
  mcc       String   @default("404")  // 404/405 for India
  mnc       String?
  lat       Float?
  lng       Float?
  azimuth   Float?
  sector    Int?
  address   String?
  operator  String?
  createdAt DateTime @default(now())

  @@unique([cellId, lac])
  @@map("cell_tower")
}

model Vehicle {
  id          String   @id @default(cuid())
  plateNumber String   @unique  // normalised Indian format
  vehicleType String?
  createdAt   DateTime @default(now())

  ownershipClaims Ownership[]

  @@map("vehicle")
}

model BankAccount {
  id            String   @id @default(cuid())
  accountNumber String
  bankName      String
  ifsc          String
  holderName    String?  // statement holder name (from import)
  createdAt     DateTime @default(now())

  transactionsSent     Transaction[]  @relation("FromAccount")
  transactionsReceived Transaction[]  @relation("ToAccount")
  ownershipClaims      Ownership[]
  paymentHandles       PaymentHandle[]

  @@unique([accountNumber, ifsc])
  @@map("bank_account")
}

// UPI Virtual Payment Addresses linked to a bank account.
model PaymentHandle {
  id        String      @id @default(cuid())
  accountId String
  account   BankAccount @relation(fields: [accountId], references: [id])
  vpa       String      @unique
  createdAt DateTime    @default(now())

  @@map("payment_handle")
}

model Location {
  id        String   @id @default(cuid())
  name      String?
  latitude  Float
  longitude Float
  h3Index   String?  // resolution ~8-9, for zone aggregation
  createdAt DateTime @default(now())

  coOccurrences       CoOccurrence[]
  physicalProximities PhysicalProximity[]

  @@index([h3Index])
  @@map("location")
}
"""

EVIDENCE_PRISMA = """\
// ============================================================================
// EVIDENCE / FILES -- R2 pointer + hash only. Never the file bytes.
// ============================================================================
enum EvidenceSourceType {
  FIR
  CDR
  BANK_STATEMENT
  SURVEILLANCE
  SOCIAL_MEDIA
  CRIMINAL_DB
  PHOTO
}

enum EvidenceOrigin {
  UPLOAD
  CHAT
  BULK
}

enum ProcessingStatus {
  UPLOADED
  SCANNING
  QUEUED
  PROCESSING
  COMPLETED
  FAILED
  NEEDS_REVIEW
  QUARANTINED
}

model EvidenceFile {
  id                  String             @id @default(cuid())
  caseId              String
  case                Case               @relation(fields: [caseId], references: [id])
  originalFileName    String
  declaredMimeType    String
  detectedMimeType    String
  sizeBytes           BigInt
  sha256Hash          String
  sha512Hash          String
  processingStatus    ProcessingStatus   @default(UPLOADED)
  processingError     String?
  storageKey          String             @unique
  scanStatus          String?
  scanEngine          String?
  scanVersion         String?
  origin              EvidenceOrigin     @default(UPLOAD)
  sourceType          EvidenceSourceType?
  suggestedSourceType EvidenceSourceType?
  classification      String?
  uploadedById        String?
  uploadedAt          DateTime           @default(now())
  ledgerTxId          String?            // AnchorEvidenceHash tx id
  importSummary       Json?              // set after import/commit; presence = idempotent guard
  importProfileId     String?            // which ImportProfile was used

  artifacts           EvidenceArtifact[]
  stageLogs           EvidenceStageLog[]
  warrantOrderFor     WarrantRequest[]

  // reverse relations from edges/embeddings that cite this file as provenance
  callRecords     CallRecord[]
  transactions    Transaction[]
  coOccurrences   CoOccurrence[]
  associations    FamilyOrAssociate[]
  ownerships      Ownership[]
  proximities     PhysicalProximity[]
  faceEmbeddings  FaceEmbedding[]
  narrativeEmbeds CaseNarrativeEmbedding[]

  @@unique([caseId, sha256Hash])
  @@index([caseId])
  @@map("evidence_file")
}

model EvidenceStageLog {
  id             String       @id @default(cuid())
  evidenceFileId String
  evidenceFile   EvidenceFile @relation(fields: [evidenceFileId], references: [id])
  stage          String
  status         String
  startedAt      DateTime
  finishedAt     DateTime?
  error          String?
  metrics        Json?

  @@index([evidenceFileId, stage])
  @@map("evidence_stage_log")
}

model EvidenceArtifact {
  id             String       @id @default(cuid())
  evidenceFileId String
  evidenceFile   EvidenceFile @relation(fields: [evidenceFileId], references: [id])
  kind           String
  storageKey     String       @unique
  sha256         String
  tool           String
  toolVersion    String
  params         Json?
  createdAt      DateTime     @default(now())

  @@index([evidenceFileId])
  @@map("evidence_artifact")
}
"""

IMPORTPROFILE_PRISMA = """\
// ============================================================================
// IMPORT PROFILES -- user-saved / system-provided column mapping profiles
// for CDR and bank statement files. Profiles are per-station or global.
// ============================================================================
enum ImportFileType {
  CDR
  BANK_STATEMENT
}

model ImportProfile {
  id          String         @id @default(cuid())
  stationId   String?        // null = global (system-provided)
  station     OrgUnit?       @relation(fields: [stationId], references: [id])
  name        String
  fileType    ImportFileType
  headerMap   Json           // { normalisedHeader: logicalField }
  dateFormat  String         // e.g. "dd/MM/yyyy HH:mm:ss"
  delimiter   String?        // null = auto-detect
  encoding    String?        // null = auto-detect
  fingerprint String[]       @default([])  // canonical header tokens for auto-match
  createdById String?
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt

  @@unique([stationId, name, fileType])
  @@map("import_profile")
}
"""

files = {
    'server/prisma/schema/edges.prisma': EDGES_PRISMA,
    'server/prisma/schema/entities.prisma': ENTITIES_PRISMA,
    'server/prisma/schema/evidence.prisma': EVIDENCE_PRISMA,
    'server/prisma/schema/importprofile.prisma': IMPORTPROFILE_PRISMA,
}

for path, content in files.items():
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print('wrote', path)

print('All schema files written')
