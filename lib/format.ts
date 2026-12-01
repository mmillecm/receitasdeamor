const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const brl = (v: number | null | undefined) => brlFmt.format(Number(v ?? 0));

export const num = (v: number, max = 2) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: max }).format(v);

/** Aceita "12,50" ou "12.50". Retorna NaN se vazio/inválido. */
export function parseNum(s: string): number {
  const s2 = s.trim();
  const t = s2.includes(",") ? s2.replace(/\./g, "").replace(",", ".") : s2;
  return t === "" ? NaN : Number(t);
}

/** Texto para busca: minúsculo e sem acento ("Açúcar" → "acucar"). */
export const paraBusca = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** O nome contém o termo da busca? Ignora maiúsculas e acentos. Termo vazio = tudo. */
export const casaBusca = (nome: string, termo: string) => !termo || paraBusca(nome).includes(paraBusca(termo));

/** Data ISO (yyyy-mm-dd) de hoje no fuso local do celular. */
export function hojeISO(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function somaDias(iso: string, dias: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

export function dataBR(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y.slice(2)}`;
}

/** Dias entre hoje e a data (negativo = já venceu). */
export function diasAte(iso: string): number {
  const a = Date.parse(hojeISO() + "T00:00:00Z");
  const b = Date.parse(iso.slice(0, 10) + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

/** Data de um timestamp (venda, pagamento) no fuso do celular, ex.: 27/11/26. */
export function dataLocalBR(ts: string): string {
  return new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}
