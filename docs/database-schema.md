# BuildTrack — Database Schema

## 1. Conventions

- UUID primary keys (`uuid` / Prisma `@id @default(uuid())`)
- `createdAt`, `updatedAt` on all tables
- Soft delete via `deletedAt` where appropriate (projects, documents, photos, boq, tasks)
- Foreign keys with cascading or restrict based on ownership
- Indexes on tenant keys, foreign keys, status fields, and common filters
- Money stored as `Decimal(14, 2)`
- Percentages as `Int` 0–100 or `Decimal` where needed

Tenant root: **organizations**. All project data hangs under `projects.organizationId`.

---

## 2. Entity Relationship (Logical)

```
organizations ─┬─ organization_members ─ users
               └─ projects ─┬─ project_members ─ users
                            ├─ project_phases
                            ├─ tasks ─ task_dependencies
                            ├─ milestones
                            ├─ boq_items
                            ├─ materials / material_requests
                            ├─ daily_site_reports
                            ├─ photos
                            ├─ issues
                            ├─ approvals
                            ├─ expenses
                            ├─ documents
                            └─ activities
users ─ notifications
```

---

## 3. Tables

### users
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| email | String unique | |
| passwordHash | String | bcrypt |
| name | String | |
| phone | String? | |
| avatarUrl | String? | |
| resetTokenHash | String? | |
| resetTokenExpiresAt | DateTime? | |
| createdAt / updatedAt | DateTime | |
| deletedAt | DateTime? | |

### organizations
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| name | String | |
| slug | String unique | |
| createdAt / updatedAt | DateTime | |
| deletedAt | DateTime? | |

### organization_members
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organizationId | FK | |
| userId | FK | |
| role | Enum | ORG_OWNER, ORG_ADMIN, ORG_MEMBER |
| createdAt / updatedAt | DateTime | |
| Unique | (organizationId, userId) | |

### projects
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organizationId | FK | indexed |
| name | String | |
| projectType | String | e.g. Residential House |
| location | String | |
| description | Text? | |
| startDate | Date | |
| expectedCompletionDate | Date | |
| budget | Decimal | |
| status | Enum | PLANNING, IN_PROGRESS, ON_HOLD, COMPLETED |
| ownerUserId | FK? | homeowner |
| contractorUserId | FK? | |
| projectManagerUserId | FK? | |
| createdById | FK | |
| createdAt / updatedAt / deletedAt | | |

### project_members
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| userId | FK | |
| role | Enum | HOMEOWNER, CONTRACTOR, PROJECT_MANAGER, SITE_ENGINEER |
| createdAt / updatedAt | | |
| Unique | (projectId, userId) | |

### project_phases
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| name | String | |
| sortOrder | Int | |
| createdAt / updatedAt | | |

### tasks
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| phaseId | FK? | |
| name | String | |
| description | Text? | |
| assignedToId | FK? | |
| startDate | Date? | |
| dueDate | Date? | |
| priority | Enum | LOW, MEDIUM, HIGH, CRITICAL |
| status | Enum | NOT_STARTED, IN_PROGRESS, BLOCKED, COMPLETED |
| completionPercent | Int | 0–100 |
| createdById | FK | |
| createdAt / updatedAt / deletedAt | | |

Indexes: `(projectId, status)`, `(projectId, dueDate)`, `(assignedToId)`

### task_dependencies
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| taskId | FK | dependent |
| dependsOnTaskId | FK | prerequisite |
| Unique | (taskId, dependsOnTaskId) | |

### milestones
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| name | String | |
| description | Text? | |
| targetDate | Date | |
| actualDate | Date? | |
| status | Enum | NOT_STARTED, IN_PROGRESS, COMPLETED, DELAYED |
| completionPercent | Int | |
| createdAt / updatedAt / deletedAt | | |

### boq_items
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| item | String | |
| category | Enum | CIVIL, ELECTRICAL, … |
| unit | String | |
| quantity | Decimal | |
| estimatedRate | Decimal | |
| estimatedAmount | Decimal | computed & stored |
| actualAmount | Decimal | default 0 |
| variance | Decimal | computed & stored |
| createdAt / updatedAt / deletedAt | | |

### materials
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| organizationId | FK | catalog |
| name | String | |
| unit | String? | |
| createdAt / updatedAt | | |

### material_requests
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| materialId | FK? | |
| materialName | String | denormalized for free-text |
| quantity | Decimal | |
| unit | String? | |
| requiredDate | Date | |
| requestedById | FK | |
| priority | Enum | LOW, MEDIUM, HIGH, CRITICAL |
| status | Enum | REQUESTED, APPROVED, ORDERED, PARTIALLY_DELIVERED, DELIVERED, DELAYED, CANCELLED |
| notes | Text? | |
| createdAt / updatedAt / deletedAt | | |

Indexes: `(projectId, status)`, `(projectId, requiredDate)`

### daily_site_reports
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| reportDate | Date | |
| workCompleted | Text | |
| workersPresent | Int | |
| materialsReceived | Text? | |
| materialsUsed | Text? | |
| problemsEncountered | Text? | |
| safetyObservations | Text? | |
| notes | Text? | |
| submittedById | FK | |
| createdAt / updatedAt / deletedAt | | |

### photos
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| reportId | FK? | optional link to site report |
| issueId | FK? | optional |
| category | Enum | FOUNDATION, STRUCTURE, … |
| caption | String? | |
| takenAt | DateTime | |
| fileKey | String | |
| fileUrl | String | |
| mimeType | String | |
| uploadedById | FK | |
| createdAt / updatedAt / deletedAt | | |

### issues
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| title | String | |
| description | Text | |
| location | String? | |
| category | String? | |
| severity | Enum | LOW, MEDIUM, HIGH, CRITICAL |
| assignedToId | FK? | |
| dueDate | Date? | |
| status | Enum | OPEN, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED |
| resolution | Text? | |
| createdById | FK | |
| createdAt / updatedAt / deletedAt | | |

### approvals
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| type | Enum | MATERIAL_REQUEST, EXPENSE, CHANGE_REQUEST |
| referenceId | UUID | polymorphic FK to source entity |
| title | String | |
| description | Text? | |
| amount | Decimal? | for expenses |
| status | Enum | PENDING, APPROVED, REJECTED |
| requestedById | FK | |
| decidedById | FK? | |
| decidedAt | DateTime? | |
| comment | Text? | |
| createdAt / updatedAt | | |

Indexes: `(projectId, status)`, `(referenceId, type)`

### expenses
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| title | String | |
| category | Enum | MATERIAL, LABOUR, CONTRACTOR, TRANSPORT, EQUIPMENT, OTHER |
| amount | Decimal | |
| expenseDate | Date | |
| vendor | String? | |
| description | Text? | |
| receiptKey | String? | |
| receiptUrl | String? | |
| submittedById | FK | |
| status | Enum | DRAFT, PENDING_APPROVAL, APPROVED, REJECTED |
| createdAt / updatedAt / deletedAt | | |

### documents
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| name | String | |
| category | Enum | CONTRACT, DRAWING, BOQ, INVOICE, RECEIPT, APPROVAL, OTHER |
| fileKey | String | |
| fileUrl | String | |
| mimeType | String | |
| sizeBytes | Int | |
| uploadedById | FK | |
| createdAt / updatedAt / deletedAt | | |

### notifications
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| userId | FK | |
| organizationId | FK? | |
| projectId | FK? | |
| type | String | e.g. TASK_ASSIGNED |
| title | String | |
| body | String | |
| link | String? | |
| readAt | DateTime? | |
| createdAt / updatedAt | | |

Indexes: `(userId, readAt)`, `(userId, createdAt)`

### activities
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| projectId | FK | |
| actorId | FK? | |
| type | String | |
| message | String | |
| meta | Json? | |
| createdAt | DateTime | |

Indexes: `(projectId, createdAt)`

---

## 4. Enums (Prisma)

- `OrgRole`, `ProjectRole`
- `ProjectStatus`
- `TaskPriority`, `TaskStatus`
- `MilestoneStatus`
- `BoqCategory`
- `MaterialRequestStatus`, `Priority`
- `PhotoCategory`
- `IssueSeverity`, `IssueStatus`
- `ApprovalType`, `ApprovalStatus`
- `ExpenseCategory`, `ExpenseStatus`
- `DocumentCategory`

---

## 5. Isolation Rules

1. Resolve user → org membership before any write.
2. Resolve user → project membership (or org admin) before project-scoped access.
3. Never return rows for other organizations.
4. Soft-deleted rows excluded by default in queries.

---

## 6. Seed Expectations

Demo org **GreenBuild Constructions**, project **Green Valley Residence**, four role users, and volume targets listed in product requirements.
