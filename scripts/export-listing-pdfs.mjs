import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mdToPdf } from 'md-to-pdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const listingDir = path.join(repoRoot, 'user-docs', 'zoom-listing');
const outputDir = path.join(listingDir, 'pdf');
const stylesheetPath = path.join(listingDir, 'pdf-style.css');

const docs = [
//   'tech-design.md',
  'sast-dast-evidence.md',
  'ssdlc-lite.md',
  'security-policy.md',
  'security-public.md',
  'privacy-policy-public.md',
  'data-retention-and-protection-policy.md',
  'incident-response-policy.md',
  'vulnerability-management-policy.md',
  'infrastructure-and-dependency-management-policy.md',
  'review-evidence-matrix.md',
];

async function ensureInputDocsExist() {
  for (const doc of docs) {
    const fullPath = path.join(listingDir, doc);
    try {
      await fs.access(fullPath);
    } catch {
      throw new Error(`Missing input document: ${fullPath}`);
    }
  }
}

function pdfFileName(mdFileName) {
  return mdFileName.replace(/\.md$/i, '.pdf');
}

async function exportOne(doc) {
  const inputPath = path.join(listingDir, doc);
  const destPath = path.join(outputDir, pdfFileName(doc));

  const result = await mdToPdf(
    { path: inputPath },
    {
      dest: destPath,
      stylesheet: [stylesheetPath],
      body_class: 'zoom-listing-doc',
      pdf_options: {
        format: 'LETTER',
        printBackground: true,
        displayHeaderFooter: true,
        margin: {
          top: '16mm',
          right: '12mm',
          bottom: '18mm',
          left: '12mm',
        },
        headerTemplate:
          '<div style="width:100%;padding:0 12mm;font-size:8px;color:#6b7280;text-align:right;font-family:Segoe UI,Arial,sans-serif;">AttendFlow Technical Documentation</div>',
        footerTemplate:
          '<div style="width:100%;padding:0 12mm;font-size:8px;color:#6b7280;text-align:right;font-family:Segoe UI,Arial,sans-serif;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      },
    }
  );

  if (!result) {
    throw new Error(`Failed to export PDF: ${doc}`);
  }

  return destPath;
}

async function main() {
  await ensureInputDocsExist();
  await fs.mkdir(outputDir, { recursive: true });

  const outputs = [];
  for (const doc of docs) {
    const out = await exportOne(doc);
    outputs.push(path.relative(repoRoot, out));
  }

  console.log('Generated PDFs:');
  for (const out of outputs) {
    console.log(`- ${out}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
