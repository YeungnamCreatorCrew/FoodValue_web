"use client";

import Form from "next/form";
import Link from "next/link";
import { useState } from "react";
import styles from "./news.module.css";

type Props = { keyword: string; source?: string; period?: number; names: readonly string[]; resetHref: string };

export function NewsSearch({ keyword, source, period, names, resetHref }: Props) {
  const [value, setValue] = useState(keyword);
  const query = value.replace(/\s+/g, "");
  const suggestions = query
    ? names.filter(name => name.includes(query) && name !== query).slice(0, 5)
    : [];

  return <Form action="/news" className={styles.search} role="search" prefetch={false}>
    {source && <input type="hidden" name="source" value={source} />}
    {period && <input type="hidden" name="days" value={period} />}
    <label htmlFor="news-search" className="sr-only">품목명이나 뉴스 검색</label>
    <input id="news-search" type="search" name="q" value={value} onChange={event => setValue(event.target.value)}
      placeholder="품목명이나 뉴스 검색 (예: 고구마, 출하)" maxLength={100} autoComplete="off"
      list={suggestions.length ? "news-item-suggestions" : undefined} />
    {suggestions.length > 0 && <datalist id="news-item-suggestions">
      {suggestions.map(name => <option key={name} value={name} />)}
    </datalist>}
    <button type="submit">검색</button>
    {keyword && <Link className="fv-link" href={resetHref} prefetch={false}>초기화</Link>}
  </Form>;
}
