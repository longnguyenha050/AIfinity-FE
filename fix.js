const fs = require('fs');
let content = fs.readFileSync('src/api/client.ts', 'utf8');
content = content.replace('getKeyframeNeighbors,\n};', `getKeyframeNeighbors,
  uploadAndMergeCSVs,
  uploadDirectCSV,
};

async function uploadAndMergeCSVs(files: File[]): Promise<InspectionMergeResponse> {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));
  const res = await fetch(BASE_URL + "/inspection/merge", { method: "POST", body: formData });
  if (!res.ok) throw new Error("Failed to merge");
  return res.json();
}

async function uploadDirectCSV(file: File): Promise<InspectionMergeResponse> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(BASE_URL + "/inspection/parse", { method: "POST", body: formData });
  if (!res.ok) throw new Error("Failed to parse");
  return res.json();
}
`);
fs.writeFileSync('src/api/client.ts', content);
