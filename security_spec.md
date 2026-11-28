# ROOM 101 Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity & Role Integrity**: No user may self-assign `admin`, `principal`, or `coordinator` during registration unless verified as the bootstrapped owner (`jeremmycomms@gmail.com` with `email_verified == true`) or updated by an existing Admin.
2. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}` and are readable only by the owning user or an Admin. Non-PII role lookup lives in `/staff_roles/{userId}`.
3. **Classroom Scoping**: Every operational document in Room 101 (`students`, `teachers`, `timetable`, `attendance`, `classroom_status`, `sensor_data`, `automation_settings`, `device_status`, `notifications`, `settings`) must carry `classroomId == "room_101"`.
4. **Immutable Audit Fields**: `createdAt`, `uid`, `recordedByUid`, and `personId` on attendance records cannot be mutated after creation.
5. **Strict Server Timestamps**: Creation timestamps (`createdAt`, `recordedAt`) and update timestamps (`updatedAt`) must equal `request.time`.
6. **Path & Payload Bounds**: Every document ID must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string has an explicit `.size()` ceiling, and every object enforces strict `keys().hasAll(...)` + `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Read/Write**: Unauthenticated user attempts `get` on `/students/STU-101`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Signed-in user with `email_verified: false` attempts `create` on `/attendance/att_1`. Expected: `PERMISSION_DENIED`.
3. **Self-Privilege Escalation**: Non-admin user attempts `create` on `/users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
4. **Role Update Bypass**: Teacher attempts `update` on `/staff_roles/{uid}` changing `role` from `"teacher"` to `"admin"`. Expected: `PERMISSION_DENIED`.
5. **PII Scraping**: Principal or Teacher attempts `get` on `/users/{otherUid}` to read another user's email. Expected: `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Admin attempts `create` on `/students/STU-999` with extra ghost field `isVerified: true`. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: Admin attempts `create` on `/students/${'A'.repeat(200)}` or `/students/bad$id`. Expected: `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Operator attempts `create` on `/attendance/att_2` with client-forged `createdAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
9. **Attendance Identity Spoofing**: Teacher attempts `create` on `/attendance/att_3` with `recordedByUid` set to another user's UID. Expected: `PERMISSION_DENIED`.
10. **Terminal Notification Reopen**: Coordinator attempts `update` on a `resolved` notification to mutate `type` or reopen without Admin privileges. Expected: `PERMISSION_DENIED`.
11. **Unbounded Array Injection**: Admin attempts `create` on `/teachers/TCH-01` with 25 subjects (`subjects.size() > 10`). Expected: `PERMISSION_DENIED`.
12. **Cross-Classroom / Unscoped List Query**: Authenticated user runs `list` on `/students` without `where('classroomId', '==', 'room_101')`. Expected: `PERMISSION_DENIED`.
