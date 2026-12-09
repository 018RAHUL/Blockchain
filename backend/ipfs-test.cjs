
const fs = require('fs');
const path = require('path');

async function uploadToIPFS() {
  try {
    const jwt = process.env.PINATA_JWT;

    if (!jwt) {
      throw new Error('PINATA_JWT environment variable is missing.');
    }

    const filePath = process.argv[2];

    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error('Provide a valid file path.');
    }

    const fileBuffer = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);

    const file = new Blob([fileBuffer]);

    const formData = new FormData();
    formData.append('file', file, fileName);
    formData.append('network', 'public');

    console.log('Uploading file to Pinata IPFS...');

    const response = await fetch(
      'https://uploads.pinata.cloud/v3/files',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`
        },
        body: formData
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || JSON.stringify(result)
      );
    }

    const cid = result.data.cid;
    const gatewayUrl =
      `https://gateway.pinata.cloud/ipfs/${cid}`;

    console.log('\n========== IPFS UPLOAD SUCCESS ==========');
    console.log('File Name:', result.data.name);
    console.log('File Size:', result.data.size, 'bytes');
    console.log('IPFS CID:', cid);
    console.log('Gateway URL:', gatewayUrl);
    console.log('=========================================\n');

  } catch (error) {
    console.error('\nIPFS UPLOAD FAILED:', error.message);
    process.exitCode = 1;
  }
}

uploadToIPFS();
