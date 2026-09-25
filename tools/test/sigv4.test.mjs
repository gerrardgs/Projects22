// Expected signatures were produced on 25 Sep 2026 by the official AWS SDK v3
// (@aws-sdk/s3-request-presigner for presign, @smithy/signature-v4 for header auth) with the same
// inputs. Matching them proves this zero-dependency signer is byte-for-byte equivalent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { presignUrl, signRequest } from '../lib/sigv4.mjs';

export const SIGV4_VECTORS = {
  creds: { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY' },
  date: '2026-09-25T08:00:00Z',
  endpoint: 'https://acc123.r2.cloudflarestorage.com',
  bucket: 'lentera-media',
  cases: [
    { key: 'c/newscenter/news/2609/abc.jpg', presign: 'fdf9b9101efd8e26f78afc7faea8dc733e61707dfe27d80218f98fb837cdda72', header: '5fa25e97079ae0e021b77e56a0e38b6718ca94a4287c0cae084e7bcc430b8c51' },
    { key: 'c/newscenter/news/2609/0tqWkGErXsYLgVFXDZERkH7bAPEPOgqTCdY=.jpg', presign: '203971b566817cb3c5299408455535939acb6c9dffc31f8ecd985a4f82041cee', header: 'f9cd5001630b66af8843f0ff454deedca0af28c50140bcd34c84f1d9532ff983' },
    { key: 'upload/WhatsApp Image 2026-04-23 at 17-02-07.jpg', presign: '87723cbd9a0fd2174ad2d775e48309b70ac438f2763508f1167db536c3d70d70', header: '9a0f0510ac703c4cc04fff9d1a07720c266a3b20689d7fce51c2eee3f791c583' },
  ],
};

const V = SIGV4_VECTORS;

for (const c of V.cases) {
  test(`presigned PUT matches AWS SDK: ${c.key}`, () => {
    const url = new URL(presignUrl({
      method: 'PUT', endpoint: V.endpoint, bucket: V.bucket, key: c.key, creds: V.creds, date: new Date(V.date), expiresIn: 900,
      signHeaders: { 'content-type': 'image/jpeg' },
      extraQuery: { 'X-Amz-Content-Sha256': 'UNSIGNED-PAYLOAD', 'x-id': 'PutObject' },
    }));
    assert.equal(url.searchParams.get('X-Amz-Signature'), c.presign);
    assert.equal(url.searchParams.get('X-Amz-SignedHeaders'), 'content-type;host');
  });

  test(`header-auth PUT matches AWS SDK: ${c.key}`, () => {
    const { headers } = signRequest({
      method: 'PUT', endpoint: V.endpoint, bucket: V.bucket, key: c.key, creds: V.creds, date: new Date(V.date),
      headers: { 'content-type': 'image/jpeg' }, body: 'hello lentera',
    });
    assert.match(headers.authorization, /SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, /);
    assert.equal(headers.authorization.split('Signature=')[1], c.header);
  });
}
