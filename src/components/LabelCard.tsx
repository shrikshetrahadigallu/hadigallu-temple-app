import { forwardRef } from 'react';
import { addrLines, LabelTo } from '../lib/labels';

/** One prasada address label (To / From), same look as the ಪ್ರಸಾದ ವಿಳಾಸ ಲೇಬಲ್ page. */
export const LabelCard = forwardRef<HTMLElement, { to: LabelTo; from: string[] }>(({ to, from }, ref) => (
  <article className="lab2" ref={ref}>
    <div className="lt">To :</div>
    <div className="lc to">
      <b>{to.name}</b>
      {addrLines(to).map((l, i) => <div key={i}>{l}</div>)}
      {to.phone && <div>M : {to.phone}</div>}
    </div>
    <div className="lt">From :</div>
    <div className="lc fr">
      <b>{from[0]}</b>
      {from.slice(1).map((l, i) => <div key={i}>{l}</div>)}
    </div>
  </article>
));
