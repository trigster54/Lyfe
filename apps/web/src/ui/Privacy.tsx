import { PageHeader } from './Card';

/** Public privacy policy (linked from the WHOOP developer app). Shown without unlocking. */
export function Privacy() {
  const h = 'mt-6 mb-2 text-lg font-semibold';
  return (
    <main className="pt-safe-6 mx-auto max-w-2xl px-5 pb-16 text-[15px] leading-relaxed">
      <PageHeader title="Lyfe privacy policy" subtitle="Last updated 28 November 2026" />
      <p>
        Lyfe is a personal app used by its owner only. It is not offered to the public and does not sell, share or advertise with any
        data.
      </p>
      <h2 className={h}>What Lyfe stores</h2>
      <p>
        Health, wellbeing, nutrition, training, study and finance entries you make, plus WHOOP data you choose to connect (recovery,
        sleep, strain, workouts, heart rate variability, resting heart rate, profile and body measurements).
      </p>
      <h2 className={h}>Where it is stored</h2>
      <p>
        On your own device, encrypted with AES-256 using a key protected by your passcode. The passcode is never stored or sent anywhere,
        and lost passcodes cannot be recovered.
      </p>
      <p className="mt-2">
        A small server run on Cloudflare holds your WHOOP access tokens so it can fetch your WHOOP data for the app, and keeps the ids of
        recent WHOOP update notifications for up to 14 days. It does not keep copies of your health records.
      </p>
      <h2 className={h}>Backups</h2>
      <p>
        Backups are files you choose to save, for example to iCloud Drive or OneDrive. They contain only encrypted data and can only be
        opened with your passcode. Lyfe does not upload backups anywhere itself.
      </p>

      <h2 className={h}>Food lookups</h2>
      <p>
        When you search for a food or scan a barcode, the search text or barcode is sent through Lyfe's server to Open Food Facts, a
        public food database. Nothing that identifies you is sent with it, and what you eat is only stored, encrypted, on your device.
      </p>
      <p className="mt-2">The barcode scanner uses your camera on the device only; no images leave your phone.</p>

      <h2 className={h}>WHOOP</h2>
      <p>
        WHOOP data is read only; Lyfe never writes to your WHOOP account. You can disconnect at any time from the Health screen, and
        revoke access from your WHOOP account settings.
      </p>
      <h2 className={h}>Deleting your data</h2>
      <p>Use Settings &gt; Erase this device to delete everything Lyfe stores on a device.</p>
      <h2 className={h}>Contact</h2>
      <p>Questions about this policy go to the app's owner via the project's GitHub repository.</p>
    </main>
  );
}
