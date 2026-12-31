/**
 * Security Rules Verification Spec for EWVO Vengara (Dirty Dozen Payloads).
 * Run with @firebase/rules-unit-testing against the Firestore emulator if installed.
 */

export const DIRTY_DOZEN_EXPECTATIONS = [
  { id: 1, name: 'Unauthenticated write to /site/config', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-admin verified user write to /site/config', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Spoofed admin email with email_verified: false', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Self-assigned admin write to /admins/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection on /site/config', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field injection on /media/{mediaId}', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Oversized or invalid mediaId path variable', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Oversized brandTitle (> 80 chars) on /site/config', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized dataUrl (> 600000 chars) on /media/{mediaId}', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Forged updatedBy UID mismatch', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Client-forged updatedAt timestamp != request.time', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Collection list scraping on /site, /media, /admins', expected: 'PERMISSION_DENIED' },
] as const;

export const ALLOWED_PUBLIC_READS = [
  { path: '/site/config', operation: 'get', expected: 'ALLOW' },
  { path: '/media/m_12345_abc', operation: 'get', expected: 'ALLOW' },
] as const;
