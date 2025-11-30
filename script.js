// Basic parser & UI wiring for .bytes or text file
// NOTE: This script does heuristic extraction (UIDs, hex-like codes, and readable lines).
// It won't modify game files in unsafe ways — it only extracts readable strings.

const fileInput = document.getElementById('fileUpload');
const parseBtn = document.getElementById('parseBtn');
const downloadBtn = document.getElementById('downloadBtn');
const loading = document.getElementById('loadingIndicator');
const notification = document.getElementById('notification');

const resultsSection = document.getElementById('results');
const uidsEl = document.getElementById('uids');
const hexsEl = document.getElementById('hexs');
const otherTextEl = document.getElementById('otherText');

let lastExtractText = '';

fileInput.addEventListener('change', () => {
  parseBtn.disabled = !fileInput.files.length;
  notification.style.display = 'none';
});

parseBtn.addEventListener('click', async () => {
  if(!fileInput.files.length) return;
  setLoading(true);
  try {
    const file = fileInput.files[0];
    const txt = await file.text(); // read as text (bytes files often contain readable ASCII)
    // Heuristic extraction
    const lines = txt.split(/\r?\n/);
    // Extract UIDs: common patterns like UID: 12345 or "UID" + digits or uid_...
    const uidRegex = /\b(?:UID|Uid|uid)[\s:=_-]*([A-Za-z0-9\-_:]{4,40})\b/g;
    const hexRegex = /\b0x[a-fA-F0-9]{4,64}\b|\b[A-Fa-f0-9]{6,}\b/g;
    const potentialHex = new Set();
    const potentialUids = new Set();
    const readableLines = [];

    for (const l of lines){
      // ignore long binary junk by length threshold for "readable lines"
      if(l.trim().length && l.length < 800){
        readableLines.push(l.trim());
      }
      let m;
      while((m = uidRegex.exec(l)) !== null){
        potentialUids.add(m[1]);
      }
      while((m = hexRegex.exec(l)) !== null){
        // simple filter: require letters or length >=6 to avoid many numbers
        const candidate = m[0];
        potentialHex.add(candidate);
      }
    }

    // If none found with UID pattern, look for short GUID-like strings
    if(potentialUids.size === 0){
      // find long alphanumeric tokens
      const altUid = new Set();
      const tokenRegex = /\b[A-Za-z0-9\-_]{8,40}\b/g;
      let mm;
      while((mm = tokenRegex.exec(txt)) !== null){
        altUid.add(mm[0]);
        if(altUid.size >= 40) break;
      }
      // add a few candidates
      let count = 0;
      for(const t of altUid){
        if(count++ > 10) break;
        potentialUids.add(t);
      }
    }

    // Prepare outputs
    const uidsArr = Array.from(potentialUids).slice(0,200);
    const hexArr = Array.from(potentialHex).slice(0,200);

    uidsEl.textContent = uidsArr.length ? uidsArr.join('\n') : 'No obvious UIDs found.';
    hexsEl.textContent = hexArr.length ? hexArr.join('\n') : 'No obvious HEX codes found.';
    otherTextEl.value = readableLines.slice(0,500).join('\n');

    lastExtractText = [
      '----UIDs----',
      uidsArr.join('\n') || '',
      '',
      '----HEX Codes----',
      hexArr.join('\n') || '',
      '',
      '----Readable / Map Settings (first 500 lines)----',
      readableLines.slice(0,500).join('\n')
    ].join('\n');

    resultsSection.style.display = 'block';
    downloadBtn.disabled = false;
    notification.style.display = 'none';
  } catch (err) {
    console.error(err);
    notification.textContent = 'File read error: ' + (err && err.message ? err.message : String(err));
    notification.style.display = 'block';
  } finally {
    setLoading(false);
  }
});

downloadBtn.addEventListener('click', () => {
  if(!lastExtractText) return;
  const blob = new Blob([lastExtractText], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'extracted-craftland.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

document.getElementById('copyAll').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(lastExtractText || '');
    alert('Copied to clipboard');
  } catch (e) {
    alert('Copy failed. You can manually select and copy.');
  }
});

document.getElementById('clearBtn').addEventListener('click', () => {
  fileInput.value = '';
  parseBtn.disabled = true;
  downloadBtn.disabled = true;
  resultsSection.style.display = 'none';
  uidsEl.textContent = '—';
  hexsEl.textContent = '—';
  otherTextEl.value = '';
  lastExtractText = '';
  notification.style.display = 'none';
});

function setLoading(on){
  loading.style.display = on ? 'block' : 'none';
  parseBtn.disabled = on || !fileInput.files.length;
  downloadBtn.disabled = on;
}