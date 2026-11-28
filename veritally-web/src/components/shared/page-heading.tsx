import type { ReactNode } from "react";

type PageHeadingProps = {
  index: string;
  title: string;
  lede: string;
  note?: string;
  actions?: ReactNode;
};

export function PageHeading({ index, title, lede, note, actions }: PageHeadingProps) {
  return (
    <header className="page-head">
      <div>
        <span className="page-index">{index}</span>
        <h1 className="page-title">{title}</h1>
        <p className="page-lede">{lede}</p>
      </div>
      {note && <p className="page-note">{note}</p>}
      {actions && <div className="head-actions">{actions}</div>}
    </header>
  );
}
