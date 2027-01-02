// One thing of the Shop on its own screen: a pet in stock or anything else for sale. The picture on one side, what it is and
// the button that buys it on the other; upright, the picture is on top.
import type { ComponentProps, ReactNode } from "react";
import { Facts, STAGE } from "./kit";

interface Props {
  picture: ReactNode;
  /** under the picture: others to pick from */
  under?: ReactNode;
  title: string;
  scientific?: string;
  blurb: string;
  /** between the description and the facts: how it would do in this tank */
  notes?: ReactNode;
  facts: ComponentProps<typeof Facts>["items"];
  /** under the facts */
  more?: ReactNode;
  /** (none for what is yours already) */
  price?: string;
  /** what the button says; it can't be pressed while `stop` says why not */
  action: string;
  stop?: string | null;
  press(): void;
}

export function Detail({ picture, under, title, scientific, blurb, notes, facts, more, price, action, stop, press }: Props) {
  return (
    <div className="tw:gap-x-9 tw:min-[900px]:grid tw:min-[900px]:grid-cols-[3fr_2fr] tw:low:grid tw:low:grid-cols-2">
      <div className="tw:self-start tw:pt-1 tw:min-[900px]:sticky tw:min-[900px]:top-0 tw:low:sticky tw:low:top-0">
        <span data-stage className={`${STAGE} tw:aspect-4/3 tw:max-h-[min(46dvh,560px)] tw:w-full tw:rounded-[18px] tw:min-[900px]:max-h-[calc(100dvh-260px)] tw:low:max-h-[calc(100dvh-170px)]`}>{picture}</span>
        {under}
      </div>
      <div className="tw:pt-3 tw:min-[900px]:pt-1">
        <span role="heading" aria-level={3} className="tw:block tw:font-(family-name:--serif) tw:text-[25px] tw:leading-tight tw:font-medium tw:min-[900px]:text-[30px]">{title}</span>
        {scientific && <i className="tw:text-[13.5px] tw:text-dim">{scientific}</i>}
        <span className="tw:mt-2.5 tw:mb-3 tw:block tw:text-[14.5px] tw:leading-normal">{blurb}</span>
        {notes && <div className="tw:mb-3 tw:grid tw:gap-1.5">{notes}</div>}
        {facts.length > 0 && <Facts items={facts} />}
        {more}
        {/* buying it: always in reach at the bottom, on a dark ground where a long page scrolls under it */}
        <div className={`tw:sticky tw:bottom-[-15px] tw:z-2 tw:mt-1 tw:-mb-4 tw:flex tw:items-center tw:gap-4 tw:from-transparent tw:to-night tw:to-30% tw:pt-3 tw:pb-4 ${facts.length > 4 ? "tw:bg-linear-to-b tw:shadow-[0_8px_0_var(--night)]" : "tw:low:bg-linear-to-b tw:low:shadow-[0_8px_0_var(--night)]"}`}>
          {price && <span className="tw:text-[21px] tw:font-semibold tw:text-gold tw:tabular-nums">{price}</span>}
          <button type="button" data-key="buy" disabled={!!stop} onClick={press} className="tw:min-h-12 tw:min-w-0 tw:flex-1 tw:rounded-[14px] tw:bg-gold tw:px-3 tw:text-[15px] tw:leading-tight tw:font-semibold tw:text-balance tw:text-night tw:disabled:cursor-default tw:disabled:bg-[#2c3b3c] tw:disabled:text-dim">{stop || action}</button>
        </div>
      </div>
    </div>
  );
}
