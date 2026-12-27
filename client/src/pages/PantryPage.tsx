import { useState } from "react";
import { Link } from "react-router-dom";
import { BarcodeScanner } from "../components/BarcodeScanner";
import { ProductPicker } from "../components/ProductPicker";
import { Badge, Button, Card, EmptyState, ErrorState, Field, PageHeader, SkeletonList } from "../components/ui";
import { useAddPantry, useAddPreset, usePantry, usePresets, useRemovePantry, useUpdatePantry } from "../hooks/queries";
import { ApiError, api } from "../lib/api";
import { daysUntil, fmtAmount, isRuLike, localName } from "../lib/format";
import type { PantryItem, Product, Unit } from "../lib/types";
import { CATEGORY_EMOJI } from "../lib/types";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

interface OffCandidate {
  barcode: string;
  name: string;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  allergens: string[];
}

const defaultUnitFor = (p: Product): Unit => (p.category === "beverages" || p.category === "oils" ? "ML" : p.gramsPerPiece && p.gramsPerPiece >= 30 ? "PCS" : "G");
const defaultQty = (u: Unit): number => (u === "PCS" ? 1 : 500);

const ExpiryBadge = ({ date }: { date: string | null }) => {
  const { t } = usePrefs();
  const d = daysUntil(date);
  if (d === null) return null;
  if (d < 0) return <Badge tone="red">⚠ {t("pantry.expired")}</Badge>;
  if (d <= 3) return <Badge tone="amber">⏳ {d === 0 ? t("pantry.today") : t("pantry.inDays", { n: d })}</Badge>;
  return <Badge tone="slate">{t("pantry.inDays", { n: d })}</Badge>;
};

const Row = ({ item }: { item: PantryItem }) => {
  const { t, lang, units } = usePrefs();
  const update = useUpdatePantry();
  const remove = useRemovePantry();
  const [qty, setQty] = useState(String(item.quantity));
  const d = daysUntil(item.expiresAt);
  const urgent = d !== null && d <= 3;
  const name = localName(item.product, lang);
  return (
    <li className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${urgent ? "border-amber-200 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-900/10" : "border-line dark:border-[#25322C]"}`}>
      <span className="text-2xl" aria-hidden="true">
        {item.product.emoji || CATEGORY_EMOJI[item.product.category]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {item.alwaysHave ? <Badge tone="green">∞ {t("pantry.alwaysHave")}</Badge> : <span>{fmtAmount(item.quantity, item.unit, units, lang)}</span>}
          <ExpiryBadge date={item.expiresAt} />
        </div>
      </div>
      {!item.alwaysHave && (
        <div className="flex items-center gap-1">
          <input
            aria-label={`${t("pantry.quantity")}: ${name}`}
            type="number"
            min={0}
            className="input w-24 py-1.5"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            onBlur={() => {
              const n = Number(qty);
              if (Number.isFinite(n) && n >= 0 && n !== item.quantity) update.mutate({ id: item.id, patch: { quantity: n } });
              else setQty(String(item.quantity));
            }}
          />
          <span className="text-xs text-slate-500">{t(`unit.${item.unit}` as never)}</span>
        </div>
      )}
      <Button variant="ghost" size="sm" onClick={() => remove.mutate(item.id)} aria-label={`${t("common.delete")}: ${name}`}>
        🗑
      </Button>
    </li>
  );
};

export default function PantryPage() {
  const { t, lang } = usePrefs();
  const { status } = useAuth();
  const toast = useToast();
  const pantry = usePantry();
  const presets = usePresets();
  const add = useAddPantry();
  const addPreset = useAddPreset();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState("500");
  const [unit, setUnit] = useState<Unit>("G");
  const [expiresAt, setExpiresAt] = useState("");
  const [alwaysHave, setAlwaysHave] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [candidate, setCandidate] = useState<OffCandidate | null>(null);
  const [looking, setLooking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const onScanned = (code: string) => {
    setScanning(false);
    setBarcode(code);
    void lookup(code);
  };

  const select = (p: Product) => {
    const u = defaultUnitFor(p);
    setProduct(p);
    setUnit(u);
    setQuantity(String(defaultQty(u)));
    setAlwaysHave(Boolean(p.isStaple));
    setCandidate(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    const q = Number(quantity);
    if (!alwaysHave && (!Number.isFinite(q) || q <= 0)) {
      toast.push(t("val.positive"), "error");
      return;
    }
    try {
      await add.mutateAsync({ product, quantity: q, unit, expiresAt: expiresAt || null, alwaysHave });
      toast.push(t("pantry.added", { name: localName(product, lang) }));
      setProduct(null);
      setExpiresAt("");
    } catch (err) {
      toast.push(err instanceof Error ? err.message : t("error.generic"), "error");
    }
  };

  const lookup = async (code: string = barcode) => {
    if (!/^\d{6,14}$/.test(code.trim())) {
      toast.push(t("pantry.barcodeInvalid"), "error");
      return;
    }
    setLooking(true);
    try {
      const r = await api<{ product?: Product; candidate?: OffCandidate }>(`/products/barcode/${code.trim()}`);
      if (r.product) select(r.product);
      else if (r.candidate) setCandidate(r.candidate);
    } catch (err) {
      toast.push(err instanceof ApiError && err.status === 404 ? t("pantry.barcodeNotFound") : t("error.generic"), "error");
    } finally {
      setLooking(false);
    }
  };

  const importCandidate = async () => {
    if (!candidate) return;
    try {
      const r = await api<{ product: Product }>("/products/import", { body: { barcode: candidate.barcode } });
      select(r.product);
    } catch (err) {
      toast.push(err instanceof Error ? err.message : t("error.generic"), "error");
    }
  };

  const items = pantry.data ?? [];
  const urgent = items
    .filter((i) => !i.alwaysHave && daysUntil(i.expiresAt) !== null && daysUntil(i.expiresAt)! <= 3)
    .sort((a, b) => daysUntil(a.expiresAt)! - daysUntil(b.expiresAt)!);
  const staples = items.filter((i) => i.alwaysHave);
  const regular = items.filter((i) => !i.alwaysHave && !urgent.includes(i));

  return (
    <div className="space-y-6">
      <BarcodeScanner open={scanning} onClose={() => setScanning(false)} onDetect={onScanned} />
      <PageHeader
        title={t("pantry.title")}
        subtitle={t("pantry.subtitle")}
        actions={
          <Link to="/app/cook" className="btn-secondary">
            🥘 {t("nav.cook")}
          </Link>
        }
      />

      <Card className="space-y-4 p-5">
        <h2 className="font-bold">{t("pantry.add")}</h2>
        <ProductPicker onSelect={select} label={t("pantry.product")} />
        {product && (
          <form onSubmit={submit} className="space-y-4 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/60">
            <p className="font-semibold">
              {product.emoji} {localName(product, lang)}{" "}
              <span className="text-xs font-normal text-slate-500">
                {product.kcal} {t("unit.kcal")} · {t("macro.p")} {product.protein} · {t("macro.f")} {product.fat} · {t("macro.c")} {product.carbs} /100g
              </span>
            </p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label={t("pantry.quantity")} htmlFor="qty">
                <input id="qty" type="number" min={0} step="any" className="input" value={quantity} disabled={alwaysHave} onChange={(e) => setQuantity(e.target.value)} />
              </Field>
              <Field label={t("pantry.unit")} htmlFor="unit">
                <select id="unit" className="input" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                  <option value="G">{t("unit.G")}</option>
                  <option value="ML">{t("unit.ML")}</option>
                  <option value="PCS">{t("unit.PCS")}</option>
                </select>
              </Field>
              <Field label={t("pantry.expiry")} htmlFor="expiry">
                <input id="expiry" type="date" className="input" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
              </Field>
              <div className="flex items-end">
                <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-sm font-medium">
                  <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={alwaysHave} onChange={(e) => setAlwaysHave(e.target.checked)} />
                  {t("pantry.alwaysHave")}
                </label>
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" loading={add.isPending}>
                {t("pantry.addBtn")}
              </Button>
              <Button variant="ghost" onClick={() => setProduct(null)}>
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        )}

        <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2 dark:border-[#25322C]">
          <div>
            <p className="label">{t("pantry.presets")}</p>
            <div className="flex flex-wrap gap-2">
              {presets.data?.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="chip"
                  disabled={addPreset.isPending}
                  onClick={async () => {
                    const n = await addPreset.mutateAsync(p);
                    toast.push(t("pantry.presetAdded", { n }));
                  }}
                >
                  <span aria-hidden="true">{p.emoji}</span> {isRuLike(lang) ? p.titleRu : p.title}
                </button>
              ))}
              {presets.isLoading && <span className="text-sm text-slate-400">{t("common.loading")}</span>}
            </div>
          </div>
          <div>
            <label htmlFor="barcode" className="label">
              {t("pantry.barcode")} <span className="font-normal text-slate-400">({t("common.optional")})</span>
            </label>
            <div className="flex gap-2">
              <input id="barcode" inputMode="numeric" className="input" placeholder="4600000000000" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
              <Button variant="secondary" className="shrink-0 whitespace-nowrap" loading={looking} onClick={() => lookup()}>
                {t("pantry.lookup")}
              </Button>
              <Button variant="secondary" className="shrink-0 whitespace-nowrap" onClick={() => setScanning(true)}>
                📷 {t("pantry.scan")}
              </Button>
            </div>
            {candidate && (
              <div className="mt-2 rounded-lg bg-sky-50 p-3 text-sm dark:bg-sky-900/20">
                <p className="font-semibold">{candidate.name}</p>
                <p className="text-xs text-slate-500">
                  {candidate.kcal} {t("unit.kcal")} · {t("macro.p")} {candidate.protein} · {t("macro.f")} {candidate.fat} · {t("macro.c")} {candidate.carbs}
                </p>
                {status === "authed" ? (
                  <Button size="sm" className="mt-2" onClick={importCandidate}>
                    {t("pantry.import")}
                  </Button>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">{t("pantry.importNeedsAccount")}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      {pantry.isLoading && <SkeletonList rows={4} height="h-16" />}
      {pantry.isError && <ErrorState error={pantry.error} onRetry={() => pantry.refetch()} />}
      {pantry.isSuccess && items.length === 0 && <EmptyState emoji="🧺" title={t("pantry.empty")} text={t("pantry.emptyText")} />}

      {urgent.length > 0 && (
        <section aria-labelledby="exp">
          <h2 id="exp" className="mb-3 font-bold text-amber-700 dark:text-amber-300">
            ⏳ {t("pantry.expiringSoon")} ({urgent.length})
          </h2>
          <ul className="space-y-2">
            {urgent.map((i) => (
              <Row key={i.id} item={i} />
            ))}
          </ul>
        </section>
      )}
      {regular.length > 0 && (
        <section aria-labelledby="all">
          <h2 id="all" className="mb-3 font-bold">
            {t("pantry.items")} ({regular.length})
          </h2>
          <ul className="space-y-2">
            {regular.map((i) => (
              <Row key={i.id} item={i} />
            ))}
          </ul>
        </section>
      )}
      {staples.length > 0 && (
        <section aria-labelledby="stp">
          <h2 id="stp" className="mb-3 font-bold">
            ∞ {t("pantry.staples")} ({staples.length})
          </h2>
          <ul className="space-y-2">
            {staples.map((i) => (
              <Row key={i.id} item={i} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
