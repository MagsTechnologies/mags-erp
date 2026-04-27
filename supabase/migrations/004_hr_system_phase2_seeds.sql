-- =====================================================================
-- HR Management System — Phase 2: Seed templates
-- Tungsten for Software Development and AI LLC (MAGS), Amman, Jordan
--
-- Populates:
--   - document_templates       (NDAs, compliance, handbooks, ...)
--   - clearance_templates      (IT/Finance/HR/Department/Compliance)
--   - onboarding_templates     (HR/IT/Department, entity & division aware)
--
-- Idempotent: adds unique keys to each template table, then uses
-- INSERT ... ON CONFLICT DO UPDATE so re-running refreshes content
-- without breaking existing FK references from employee_documents,
-- clearance_items, or onboarding_items.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. UNIQUE KEYS FOR UPSERT
-- ---------------------------------------------------------------------

ALTER TABLE document_templates
  DROP CONSTRAINT IF EXISTS document_templates_type_name_key;
ALTER TABLE document_templates
  ADD  CONSTRAINT document_templates_type_name_key UNIQUE (document_type, name);

ALTER TABLE clearance_templates
  DROP CONSTRAINT IF EXISTS clearance_templates_cat_item_key;
ALTER TABLE clearance_templates
  ADD  CONSTRAINT clearance_templates_cat_item_key UNIQUE (category, item_name);

ALTER TABLE onboarding_templates
  DROP CONSTRAINT IF EXISTS onboarding_templates_cat_item_key;
ALTER TABLE onboarding_templates
  ADD  CONSTRAINT onboarding_templates_cat_item_key UNIQUE (category, item_name);

-- ---------------------------------------------------------------------
-- 1. DOCUMENT TEMPLATES (15 core documents)
--    applies_to_entities NULL  = applies to ALL entities
--    applies_to_divisions NULL = applies to ALL divisions
--    expiry_months NULL        = no expiry
-- ---------------------------------------------------------------------

INSERT INTO document_templates
  (document_type, name, description, applies_to_entities, applies_to_divisions,
   applies_to_employment_types, is_required, expiry_months)
VALUES
  -- Universal employment documents
  ('nda_crca', 'NDA & Confidentiality Agreement (CRCA)',
   'Non-Disclosure & Confidentiality, Restraint of Competition Agreement. Required for all hires.',
   NULL, NULL, NULL, true, NULL),

  ('non_compete', 'Non-Compete Clause',
   'Restricts engagement with competing entities during and after employment per Jordanian Labour Law.',
   NULL, NULL, ARRAY['full_time','part_time','contract'], true, NULL),

  ('ip_assignment', 'Intellectual Property Assignment',
   'Assigns ownership of all work product, code, designs and inventions to the company.',
   NULL, ARRAY['technologies','studio'], NULL, true, NULL),

  ('code_of_conduct', 'Code of Conduct',
   'MAGS Group standards of professional behavior, ethics and workplace conduct.',
   NULL, NULL, NULL, true, NULL),

  ('handbook_ack', 'Employee Handbook Acknowledgment',
   'Acknowledges receipt and understanding of the MAGS Employee Handbook.',
   NULL, NULL, NULL, true, NULL),

  ('data_protection', 'Data Protection & GDPR Acknowledgment',
   'Confirms understanding of data privacy obligations including GDPR for EU clients.',
   NULL, NULL, NULL, true, 24),

  -- Healthcare / Juva
  ('hipaa_baa', 'HIPAA Business Associate Agreement',
   'Required for staff handling protected health information at Juva clinic operations.',
   ARRAY['juva'], NULL, NULL, true, 12),

  ('patient_data_confidentiality', 'Patient Data Confidentiality Agreement',
   'Additional confidentiality obligations specific to clinical / patient records.',
   ARRAY['juva'], NULL, NULL, true, 12),

  -- Debt settlement (Zlend / BSDS) — US compliance
  ('tsr_compliance', 'Telemarketing Sales Rule (TSR) Compliance',
   'FTC TSR training acknowledgment for debt-relief outbound operations.',
   ARRAY['zlend','bsds'], NULL, NULL, true, 12),

  ('fdcpa_compliance', 'FDCPA Compliance Acknowledgment',
   'Fair Debt Collection Practices Act training for collection-adjacent activity.',
   ARRAY['zlend','bsds'], NULL, NULL, true, 12),

  ('udaap_compliance', 'UDAAP Compliance Training',
   'Unfair, Deceptive, or Abusive Acts or Practices training under CFPB.',
   ARRAY['zlend','bsds'], NULL, NULL, true, 12),

  ('dnc_compliance', 'Do-Not-Call Registry Compliance',
   'Acknowledgment of DNC/TCPA obligations for any outbound dialing role.',
   ARRAY['zlend','bsds'], NULL, NULL, true, 12),

  -- Contractors / freelancers
  ('independent_contractor_ack', 'Independent Contractor Acknowledgment',
   'Confirms contractor status and tax / benefit implications.',
   NULL, NULL, ARRAY['contract','freelance','commission_only'], true, NULL),

  -- Tech assets
  ('acceptable_use', 'Acceptable Use Policy',
   'Rules governing use of company hardware, accounts, networks and SaaS tools.',
   NULL, NULL, NULL, true, NULL),

  -- Catch-all
  ('custom', 'Custom Document Placeholder',
   'Slot for one-off agreements that do not fit a predefined template.',
   NULL, NULL, NULL, false, NULL)

ON CONFLICT (document_type, name) DO UPDATE SET
  description                  = EXCLUDED.description,
  applies_to_entities          = EXCLUDED.applies_to_entities,
  applies_to_divisions         = EXCLUDED.applies_to_divisions,
  applies_to_employment_types  = EXCLUDED.applies_to_employment_types,
  is_required                  = EXCLUDED.is_required,
  expiry_months                = EXCLUDED.expiry_months;

-- ---------------------------------------------------------------------
-- 2. CLEARANCE TEMPLATES (offboarding checklist)
-- ---------------------------------------------------------------------

INSERT INTO clearance_templates
  (category, item_name, item_name_ar, applies_to_entities, is_required,
   default_responsible_role, sort_order)
VALUES
  -- IT
  ('it', 'Return company laptop / workstation',         'إعادة جهاز الحاسوب', NULL, true,  'it_admin',  10),
  ('it', 'Return monitor, peripherals & accessories',   'إعادة الملحقات',     NULL, true,  'it_admin',  20),
  ('it', 'Disable company email account',               'إيقاف البريد الإلكتروني', NULL, true,  'it_admin',  30),
  ('it', 'Revoke SSO / Microsoft 365 / Google Workspace access', NULL,         NULL, true,  'it_admin',  40),
  ('it', 'Revoke GitHub / GitLab access',               NULL,                  ARRAY['mags'], false, 'it_admin',  50),
  ('it', 'Revoke Supabase / database access',           NULL,                  ARRAY['mags'], false, 'it_admin',  60),
  ('it', 'Revoke VPN access',                           NULL,                  NULL, true,  'it_admin',  70),
  ('it', 'Revoke Slack / Teams workspace access',       NULL,                  NULL, true,  'it_admin',  80),
  ('it', 'Revoke Five9 / dialer agent license',         NULL,                  ARRAY['zlend','bsds'], true, 'it_admin', 90),
  ('it', 'Revoke CRM (Forth/Credo/EVVO) access',        NULL,                  ARRAY['zlend','bsds'], true, 'it_admin', 100),
  ('it', 'Revoke clinic / patient system access',       NULL,                  ARRAY['juva'], true,  'it_admin', 110),
  ('it', 'Wipe and re-image device',                    NULL,                  NULL, true,  'it_admin', 120),
  ('it', 'Return access cards / building keys',         'إعادة بطاقات الدخول', NULL, true, 'office_admin', 130),

  -- Finance
  ('finance', 'Calculate end-of-service indemnity (per Jordanian Labour Law)', NULL, ARRAY['mags'], true, 'finance', 10),
  ('finance', 'Process final salary payment',                                  NULL, NULL, true,  'finance',  20),
  ('finance', 'Process pro-rated leave payout',                                NULL, NULL, true,  'finance',  30),
  ('finance', 'Settle outstanding commissions',                                NULL, NULL, false, 'finance',  40),
  ('finance', 'Settle outstanding expense reimbursements',                     NULL, NULL, false, 'finance',  50),
  ('finance', 'Recover advances / loans / equipment fees',                     NULL, NULL, false, 'finance',  60),
  ('finance', 'Issue final pay stub',                                          NULL, NULL, true,  'finance',  70),

  -- HR
  ('hr', 'Conduct exit interview',                              NULL, NULL, true,  'hr', 10),
  ('hr', 'Collect resignation letter / termination notice',     NULL, NULL, true,  'hr', 20),
  ('hr', 'Issue experience / service certificate',              'شهادة خبرة', NULL, true, 'hr', 30),
  ('hr', 'Update Social Security Corporation (SSC) records',    NULL, ARRAY['mags'], true, 'hr', 40),
  ('hr', 'Update Ministry of Labour records (work permit close-out)', NULL, ARRAY['mags'], false, 'hr', 50),
  ('hr', 'Archive personnel file',                              NULL, NULL, true,  'hr', 60),
  ('hr', 'Remove from org chart and directory',                 NULL, NULL, true,  'hr', 70),

  -- Department
  ('department', 'Knowledge transfer to successor',     'نقل المعرفة', NULL, true,  'manager', 10),
  ('department', 'Handover of active projects & files', NULL,          NULL, true,  'manager', 20),
  ('department', 'Transfer client / vendor relationships', NULL,       NULL, false, 'manager', 30),
  ('department', 'Return company-issued documents',     NULL,          NULL, true,  'manager', 40),
  ('department', 'Manager sign-off',                    'موافقة المدير', NULL, true, 'manager', 50),

  -- Compliance (entity-specific reaffirmations)
  ('compliance', 'Reaffirm NDA / Confidentiality post-employment', NULL, NULL, true, 'compliance_officer', 10),
  ('compliance', 'Reaffirm Non-Compete obligations',               NULL, NULL, true, 'compliance_officer', 20),
  ('compliance', 'Confirm no retained PHI / patient data',         NULL, ARRAY['juva'], true, 'compliance_officer', 30),
  ('compliance', 'Confirm no retained debtor / consumer data',     NULL, ARRAY['zlend','bsds'], true, 'compliance_officer', 40),
  ('compliance', 'Reaffirm IP assignment of work product',         NULL, ARRAY['mags'], true, 'compliance_officer', 50),
  ('compliance', 'Sign offboarding compliance attestation',        NULL, NULL, true, 'compliance_officer', 60)

ON CONFLICT (category, item_name) DO UPDATE SET
  item_name_ar             = EXCLUDED.item_name_ar,
  applies_to_entities      = EXCLUDED.applies_to_entities,
  is_required              = EXCLUDED.is_required,
  default_responsible_role = EXCLUDED.default_responsible_role,
  sort_order               = EXCLUDED.sort_order;

-- ---------------------------------------------------------------------
-- 3. ONBOARDING TEMPLATES
-- ---------------------------------------------------------------------

INSERT INTO onboarding_templates
  (category, item_name, item_name_ar, applies_to_entities, applies_to_divisions,
   is_required, default_responsible_role, sort_order)
VALUES
  -- HR — universal
  ('hr', 'Collect signed employment contract',          'استلام عقد العمل الموقع',  NULL, NULL, true,  'hr', 10),
  ('hr', 'Collect signed NDA / CRCA',                   'استلام اتفاقية السرية',   NULL, NULL, true,  'hr', 20),
  ('hr', 'Collect copy of national ID / passport',      'صورة الهوية / جواز السفر', NULL, NULL, true,  'hr', 30),
  ('hr', 'Collect personal photo for ID badge',         'صورة شخصية',              NULL, NULL, true,  'hr', 40),
  ('hr', 'Collect bank account / IBAN for payroll',     'تفاصيل الحساب البنكي',    NULL, NULL, true,  'hr', 50),
  ('hr', 'Collect emergency contact information',       'جهة اتصال للطوارئ',       NULL, NULL, true,  'hr', 60),
  ('hr', 'Collect academic & experience certificates',  'الشهادات الأكاديمية',     NULL, NULL, false, 'hr', 70),
  ('hr', 'Register with Social Security Corporation',   'تسجيل الضمان الاجتماعي', ARRAY['mags'], NULL, true, 'hr', 80),
  ('hr', 'Issue employee handbook',                     'دليل الموظف',             NULL, NULL, true,  'hr', 90),
  ('hr', 'Schedule HR orientation session',             NULL,                      NULL, NULL, true,  'hr', 100),

  -- IT — universal
  ('it', 'Create company email account',                NULL, NULL, NULL, true,  'it_admin', 10),
  ('it', 'Provision Microsoft 365 / Google Workspace',  NULL, NULL, NULL, true,  'it_admin', 20),
  ('it', 'Issue laptop / workstation',                  NULL, NULL, NULL, true,  'it_admin', 30),
  ('it', 'Issue monitor, headset and peripherals',      NULL, NULL, NULL, false, 'it_admin', 40),
  ('it', 'Configure VPN access',                        NULL, NULL, NULL, true,  'it_admin', 50),
  ('it', 'Add to Slack / Teams workspace',              NULL, NULL, NULL, true,  'it_admin', 60),
  ('it', 'Sign Acceptable Use Policy',                  NULL, NULL, NULL, true,  'it_admin', 70),
  ('it', 'Issue access card / office key',              NULL, ARRAY['mags','blackstone'], NULL, false, 'office_admin', 80),

  -- IT — MAGS Technologies (engineering)
  ('it', 'Create GitHub organization invite',           NULL, ARRAY['mags'], ARRAY['technologies'], true, 'it_admin', 110),
  ('it', 'Create Supabase / database account',          NULL, ARRAY['mags'], ARRAY['technologies'], true, 'it_admin', 120),
  ('it', 'Provision Vercel / Hostinger access',         NULL, ARRAY['mags'], ARRAY['technologies'], false, 'it_admin', 130),
  ('it', 'Provision Claude / AI tooling licenses',      NULL, ARRAY['mags'], ARRAY['technologies'], false, 'it_admin', 140),
  ('it', 'Issue dev environment setup guide',           NULL, ARRAY['mags'], ARRAY['technologies'], true, 'it_admin', 150),

  -- IT — MAGS Studio (design)
  ('it', 'Provision Adobe Creative Cloud licenses',     NULL, ARRAY['mags'], ARRAY['studio'], true,  'it_admin', 160),
  ('it', 'Provision Figma team access',                 NULL, ARRAY['mags'], ARRAY['studio'], true,  'it_admin', 170),
  ('it', 'Provision Canva Pro access',                  NULL, ARRAY['mags'], ARRAY['studio'], false, 'it_admin', 180),
  ('it', 'Provision Miro workspace access',             NULL, ARRAY['mags'], ARRAY['studio'], false, 'it_admin', 190),

  -- IT — Debt Settlement (Zlend / BSDS)
  ('it', 'Provision Five9 dialer agent license',        NULL, ARRAY['zlend','bsds'], NULL, true,  'it_admin', 210),
  ('it', 'Provision Forth CRM account',                 NULL, ARRAY['zlend','bsds'], NULL, true,  'it_admin', 220),
  ('it', 'Provision Credo CRM account',                 NULL, ARRAY['zlend','bsds'], NULL, false, 'it_admin', 230),
  ('it', 'Provision EVVO platform access',              NULL, ARRAY['zlend','bsds'], NULL, false, 'it_admin', 240),
  ('it', 'Provision Set Forth / SettleiTrack access',   NULL, ARRAY['zlend','bsds'], NULL, false, 'it_admin', 250),
  ('it', 'Issue approved call scripts & rebuttals',     NULL, ARRAY['zlend','bsds'], NULL, true,  'compliance_officer', 260),
  ('it', 'Provision Talkroute / call routing access',   NULL, ARRAY['zlend','bsds'], NULL, false, 'it_admin', 270),

  -- IT — Clinic (Juva)
  ('it', 'Provision clinic / patient management system access', NULL, ARRAY['juva'], NULL, true, 'it_admin', 310),
  ('it', 'Provision EHR / EMR access',                          NULL, ARRAY['juva'], NULL, true, 'it_admin', 320),
  ('it', 'Issue HIPAA-compliant messaging account',             NULL, ARRAY['juva'], NULL, true, 'it_admin', 330),

  -- Department (managerial)
  ('department', 'Assign reporting manager & introduce team',   'تعريف بفريق العمل', NULL, NULL, true,  'manager', 10),
  ('department', 'Walkthrough of department goals & KPIs',      NULL,                NULL, NULL, true,  'manager', 20),
  ('department', 'Assign first-week tasks & buddy',             NULL,                NULL, NULL, true,  'manager', 30),
  ('department', 'Review project portfolio / client list',      NULL,                NULL, NULL, false, 'manager', 40),
  ('department', '30-day check-in scheduled',                   NULL,                NULL, NULL, true,  'manager', 50),
  ('department', '60-day performance review scheduled',         NULL,                NULL, NULL, true,  'manager', 60),
  ('department', '90-day probation review scheduled',           NULL,                NULL, NULL, true,  'manager', 70),

  -- Compliance — entity-specific training
  ('compliance', 'Complete TSR / FDCPA / UDAAP training',       NULL, ARRAY['zlend','bsds'], NULL, true, 'compliance_officer', 10),
  ('compliance', 'Complete DNC / TCPA training',                NULL, ARRAY['zlend','bsds'], NULL, true, 'compliance_officer', 20),
  ('compliance', 'Complete HIPAA training',                     NULL, ARRAY['juva'],         NULL, true, 'compliance_officer', 30),
  ('compliance', 'Sign Patient Data Confidentiality Agreement', NULL, ARRAY['juva'],         NULL, true, 'compliance_officer', 40),
  ('compliance', 'Complete Data Protection / GDPR training',    NULL, NULL, NULL, true, 'compliance_officer', 50),
  ('compliance', 'Sign IP Assignment Agreement',                NULL, NULL, ARRAY['technologies','studio'], true, 'compliance_officer', 60),
  ('compliance', 'Sign Code of Conduct',                        NULL, NULL, NULL, true, 'compliance_officer', 70)

ON CONFLICT (category, item_name) DO UPDATE SET
  item_name_ar             = EXCLUDED.item_name_ar,
  applies_to_entities      = EXCLUDED.applies_to_entities,
  applies_to_divisions     = EXCLUDED.applies_to_divisions,
  is_required              = EXCLUDED.is_required,
  default_responsible_role = EXCLUDED.default_responsible_role,
  sort_order               = EXCLUDED.sort_order;

COMMIT;
