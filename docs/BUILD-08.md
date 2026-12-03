# Build 08 — Document Intelligence (part 1)
Baseline: Build 07C CI run 162 passed. Original chat composer, logo, orbit and Structure Flow remain intact.

- Document Studio at /documents: local text extraction, editable result, copy and TXT download. Supports PDF text, DOCX main XML, XLSX raw/cached worksheet cell values, TXT/MD/CSV/JSON.
- Chat attachment handler supports document extraction for private preview, inserts visible text into the draft, explicitly signals truncation, disables web search when attaching and leaves room for a question. Actual chat requests still require the existing configured AI gateway.
- PDF.js 6.5.438 legacy modules, worker and supporting resources copied to same-origin public assets during prebuild/predev. fflate 0.8.3 used for selective bounded Office XML extraction. DTD/entity declarations rejected.
- Image OCR uses Tesseract.js 6.0.1 and core 6.0.0 with local Hindi and English 1.0.0 language data. No external inference service. Worker and object URLs cleaned up after recognition. Image size <=15 MiB, decoded dimensions <=40 MP, working long edge <=2600 px.
- Document <=10 MiB; text files <=512 KiB; Office selected expanded XML <=4 MiB; PDF up to 25 pages, XLSX up to 10 worksheets, 200 rows and 50 cells per row. Extraction capped at 9,000 characters, composer document insertion capped at 11,000 characters in total. Formatting and formulas are not evaluated; no arbitrary ZIP extraction. Scanned PDFs currently require rendering pages to images separately; OCR quality must be reviewed.
- Added five regression tests for plain text, Unicode, truncation, limits and invalid Office archive entries. Browser PDF/Office/OCR tests, deployment asset verification, actual API testing and full-document retrieval remain required.
- No production/main changes, paid API, server-side document upload or database migration.
