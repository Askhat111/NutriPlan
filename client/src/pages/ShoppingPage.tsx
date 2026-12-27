import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ProductPicker } from "../components/ProductPicker";
import { Button, Card, Disclaimer, EmptyState, ErrorState, Field, PageHeader, SkeletonList } from "../components/ui";
import { useAddShopping, useBuyShopping, useClearBought, useRemoveShopping, useShopping, useShoppingChecked } from "../hooks/queries";
import { estimateCost, fmtMoney, shoppingItemGrams } from "../lib/cost";
import { fmtAmount, localName } from "../lib/format";
import { CATEGORY_EMOJI, type Product, type ShoppingItem, type Unit } from "../lib/types";
import type { Keys } from "../i18n";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

export default function ShoppingPage() {
  const { t, lang, units } = usePrefs();
  const categoryLabel = (c: string) => t(`cat.${c in CATEGORY_EMOJI ? c : "other"}` as Keys);
  const toast = useToast();
  const list = useShopping();
  const check = useShoppingChecked();
  const add = useAddShopping();
  const remove = useRemoveShopping();
  const buy = useBuyShopping();
  const clear = useClearBought();
  const [product, setProduct] = useState<Product | null>(null);
  const [amount, setAmount] = useState("200");
  const [unit, setUnit] = useState<Unit>("G");

  const items = list.data ?? [];
  const active = items.filter((i) => !i.bought);
  const bought = items.filter((i) => i.bought);
  const checkedCount = active.filter((i) => i.checked).length;

  const groups = useMemo(() => {
    const map = new Map<string, ShoppingItem[]>();
    for (const i of active) {
      const arr = map.get(i.category) ?? [];
      arr.push(i);
      map.set(i.category, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [active]);

  const textList = () =>
    groups
      .map(([cat, rows]) => `${categoryLabel(cat)}\n${rows.map((r) => `  [${r.checked ? "x" : " "}] ${localName(r, lang)} — ${fmtAmount(r.amount, r.unit, units, lang)}`).join("\n")}`)
      .join("\n\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(textList());
      toast.push(t("shop.copied"));
    } catch {
      toast.push(t("error.generic"), "error");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!product || !Number.isFinite(n) || n <= 0) {
      toast.push(t("val.positive"), "error");
      return;
    }
    await add.mutateAsync({ product, amount: n, unit });
    setProduct(null);
  };

  if (list.isLoading) return <SkeletonList rows={5} height="h-14" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("shop.title")}
        subtitle={t("shop.subtitle")}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="secondary" onClick={copy} disabled={active.length === 0}>
              📋 {t("shop.copy")}
            </Button>
            <Button variant="secondary" onClick={() => window.print()} disabled={active.length === 0}>
              🖨 {t("shop.print")}
            </Button>
          </div>
        }
      />

      <Card className="no-print p-5">
        <h2 className="mb-3 font-bold">{t("shop.addManual")}</h2>
        <ProductPicker onSelect={(p) => { setProduct(p); setUnit(p.category === "beverages" || p.category === "oils" ? "ML" : "G"); }} label={t("pantry.product")} />
        {product && (
          <form onSubmit={submit} className="mt-3 grid items-end gap-3 sm:grid-cols-4">
            <p className="font-semibold sm:col-span-4">
              {product.emoji} {localName(product, lang)}
            </p>
            <Field label={t("pantry.quantity")} htmlFor="s-amount">
              <input id="s-amount" type="number" min={1} className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label={t("pantry.unit")} htmlFor="s-unit">
              <select id="s-unit" className="input" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                <option value="G">{t("unit.G")}</option>
                <option value="ML">{t("unit.ML")}</option>
                <option value="PCS">{t("unit.PCS")}</option>
              </select>
            </Field>
            <Button type="submit" loading={add.isPending}>
              {t("pantry.addBtn")}
            </Button>
          </form>
        )}
      </Card>

      {items.length === 0 && (
        <EmptyState
          emoji="🛒"
          title={t("shop.empty")}
          text={t("shop.emptyText")}
          action={
            <Link to="/app/plan" className="btn-primary">
              {t("nav.plan")}
            </Link>
          }
        />
      )}

      {active.length > 0 && (
        <>
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">
                {checkedCount}/{active.length} {t("shop.checked")}
              </p>
              <p className="text-sm font-semibold" title={t("cost.note")}>
                {t("shop.total")}: {fmtMoney(estimateCost(active.map((i) => ({ category: i.category, grams: shoppingItemGrams(i) }))), lang)}
              </p>
            </div>
            <Button
              loading={buy.isPending}
              disabled={checkedCount === 0}
              onClick={async () => {
                const n = await buy.mutateAsync();
                toast.push(t("shop.boughtToast", { n }));
              }}
            >
              ✅ {t("shop.markBought")}
            </Button>
          </div>

          <div className="print-only mb-4 text-xl font-bold">NutriPlan — {t("shop.title")}</div>

          <div className="stagger grid gap-4 md:grid-cols-2">
            {groups.map(([cat, rows]) => (
              <Card key={cat} className="p-4">
                <h2 className="mb-3 font-bold">
                  {CATEGORY_EMOJI[cat] ?? "🛍️"} {categoryLabel(cat)}
                </h2>
                <ul className="space-y-1">
                  {rows.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <input
                        id={`it-${r.id}`}
                        type="checkbox"
                        className="h-5 w-5 shrink-0 accent-brand-600"
                        checked={r.checked}
                        onChange={(e) => check.mutate({ id: r.id, checked: e.target.checked })}
                      />
                      <label htmlFor={`it-${r.id}`} className={`flex-1 cursor-pointer ${r.checked ? "text-slate-400 line-through" : ""}`}>
                        <span aria-hidden="true">{r.emoji} </span>
                        {localName(r, lang)}
                      </label>
                      <span className="text-sm font-semibold tabular-nums text-slate-500">{fmtAmount(r.amount, r.unit, units, lang)}</span>
                      <button type="button" className="no-print rounded-lg px-1.5 text-slate-400 hover:text-rose-500" onClick={() => remove.mutate(r.id)} aria-label={`${t("common.delete")}: ${localName(r, lang)}`}>
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </>
      )}

      {bought.length > 0 && (
        <section className="no-print">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold text-slate-500">✅ {t("shop.bought")} ({bought.length})</h2>
            <Button variant="ghost" size="sm" onClick={() => clear.mutate()}>
              {t("shop.clearBought")}
            </Button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {bought.map((b) => (
              <li key={b.id} className="chip opacity-70">
                {b.emoji} {localName(b, lang)} · {fmtAmount(b.amount, b.unit, units, lang)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Disclaimer className="no-print" />
    </div>
  );
}
