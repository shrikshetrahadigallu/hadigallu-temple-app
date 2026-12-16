import { useEffect, useState } from 'react';

/**
 * Logins break (endless token refresh → "too many requests") when a device's clock or
 * time zone is wrong. Compare the device clock with our server's clock and warn clearly.
 */
export function ClockCheck() {
  const [skewMin, setSkewMin] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const t0 = Date.now();
        const r = await fetch('/config.js?clock=' + t0, { method: 'HEAD', cache: 'no-store' });
        const t1 = Date.now();
        const d = r.headers.get('date');
        if (!d) return;
        const server = new Date(d).getTime() + (t1 - t0) / 2;
        const skew = (t1 - server) / 60000;
        if (live && Math.abs(skew) > 3) setSkewMin(Math.round(skew));
      } catch { /* offline: nothing to say */ }
    })();
    return () => { live = false; };
  }, []);
  if (!skewMin) return null;
  const ahead = skewMin > 0;
  const amt = Math.abs(skewMin) >= 90 ? `${Math.round(Math.abs(skewMin) / 6) / 10} ಗಂಟೆ` : `${Math.abs(skewMin)} ನಿಮಿಷ`;
  return (
    <div className="clockwarn" role="alert">
      <b>⏰ ಈ ಸಾಧನದ ಗಡಿಯಾರ ತಪ್ಪಾಗಿದೆ</b> (ಸುಮಾರು {amt} {ahead ? 'ಮುಂದೆ' : 'ಹಿಂದೆ'}) — ಹೀಗಾಗಿ ಲಾಗಿನ್ ಉಳಿಯುವುದಿಲ್ಲ.
      <span>ಸರಿಪಡಿಸಲು: <b>Settings → General → Date &amp; Time → "Set Automatically" ಆನ್</b> ಮಾಡಿ (Time Zone: Kolkata). Android ನಲ್ಲಿ: Settings → Date &amp; time → Automatic. ನಂತರ ಈ ಪುಟ refresh ಮಾಡಿ.</span>
    </div>
  );
}
