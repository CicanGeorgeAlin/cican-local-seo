# Privacy notice implementation worksheet

**Status: internal drafting worksheet — not a published privacy notice.**

Do not publish this document as the site's privacy notice. Complete every decision below using the actual business and service configuration, then have the final notice reviewed before collecting real enquiries or prospect data.

## 1. Data controller

- Legal name of the controller: **[REQUIRED — confirm the actual legal person or business name]**
- Trading name: CICAN LOCAL SEO
- Postal address: **[REQUIRED — provide the appropriate business correspondence address]**
- Privacy contact email: **[REQUIRED — provide a monitored address]**
- Data Protection Officer: **[State whether one is appointed; do not imply that one exists if not required or appointed]**

## 2. Data collected

### Website enquiries

The current enquiry form asks for:
- Business name
- Website URL (optional)
- Town or area
- Email address
- A privacy-information acknowledgement checkbox

The backend is designed to store these fields and a creation timestamp. The hidden honeypot field is used as an anti-spam control and should not be treated as a normal customer field.

### Business prospect research

The protected prospect workspace can store:
- Business name, category and location
- Website and publicly listed business email or phone
- Source URL, source type and date checked
- Verification status, confidence and evidence notes
- Audit and contact-review workflow statuses

Public availability does not itself establish consent or a lawful basis for direct marketing. Collect only information necessary for a defined purpose and record the source and review date.

## 3. Purposes and lawful basis — decision required

Document the lawful basis separately for each purpose. Do not use one blanket statement for unrelated processing.

- Responding to an enquiry: **[CONTROLLER TO DETERMINE AND DOCUMENT THE APPLICABLE ARTICLE 6 BASIS]**
- Maintaining prospect research records: **[CONTROLLER TO DETERMINE AND DOCUMENT THE APPLICABLE ARTICLE 6 BASIS]**
- Any direct marketing or outreach: **[SEPARATE LEGAL REVIEW REQUIRED, INCLUDING GDPR AND IRISH ePRIVACY RULES]**

The current form checkbox is worded as an acknowledgement that details will be used to respond. It must not be described as consent to marketing, and checking it must not be treated as proof that marketing is permitted.

## 4. Recipients and service providers

List the actual providers and what they process before publication:
- Website hosting: GitHub Pages / GitHub — confirm applicable service terms and data flows.
- API and database: Cloudflare Workers and D1 — **not yet confirmed as deployed**.
- Email provider: **[ADD ONLY IF/WHEN USED]**
- Other processors or recipients: **[COMPLETE FROM ACTUAL CONFIGURATION]**

Do not claim that a provider receives data unless the live configuration actually sends it there. Review international transfer arrangements and provider terms where applicable.

## 5. Retention and deletion

- Enquiry retention period: **[SET A JUSTIFIED PERIOD]**
- Prospect retention period: **[SET A JUSTIFIED PERIOD]**
- Backup/export retention: **[DOCUMENT ACTUAL BACKUP AND EXPORT PRACTICE]**
- Deletion owner and procedure: **[ASSIGN AND TEST]**

The admin status “archived” is a workflow state, not erasure. The controller must be able to locate and delete records in the live database and address relevant exports/backups according to the documented policy.

## 6. Individual rights and complaints

The final notice must explain the rights that apply in the circumstances, how a person can make a request, how identity will be checked proportionately, and how the controller will respond. Include the right to complain to the Irish Data Protection Commission and provide its current official contact route after verification.

Privacy contact route: **[REQUIRED]**

## 7. Before publication

- [ ] Confirm controller identity and contact details.
- [ ] Map actual data flows and processors.
- [ ] Decide and document a lawful basis for each purpose.
- [ ] Review direct marketing separately under Irish ePrivacy rules.
- [ ] Set retention periods and test deletion.
- [ ] Confirm international transfer information where relevant.
- [ ] Explain rights and the complaint route.
- [ ] Check that the public form, admin interface and backend match the notice.
- [ ] Obtain appropriate legal/privacy review.
- [ ] Publish the approved notice and link it beside the enquiry form and in the site footer.

**Release rule:** Do not collect real enquiries or prospect personal data until the approved notice, lawful-basis assessment, retention schedule and operational deletion procedure are in place.
