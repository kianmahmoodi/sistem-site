import { useCallback, useEffect, useState } from "react";
import { api, queryString, type Paged } from "@/lib/api";
import { downloadCsv, faNumber, money, score, toJalali, toJalaliDateTime } from "@/lib/format";
import { Button, Card, Empty, Field, Input, Modal, Pagination, Select, Skeleton, Textarea, useToast } from "@/components/ui";

export type FieldDef = {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "textarea" | "checkbox" | "password";
  options?: { value: string | number; label: string }[];
  required?: boolean;
  hint?: string;
};

export type ColumnDef = {
  key: string;
  label: string;
  format?: "money" | "date" | "datetime" | "score" | "percent" | "bool";
};

export type ResourceConfig = {
  endpoint: string;
  title: string;
  description?: string;
  fields: FieldDef[];
  columns: ColumnDef[];
  filters?: { key: string; label: string; options: { value: string | number; label: string }[] }[];
  fixedQuery?: Record<string, string | number>;
  canWrite?: boolean;
  deletable?: boolean;
};

function cellValue(row: any, column: ColumnDef) {
  const value = row[column.key];
  if (column.format === "money") return money(value);
  if (column.format === "date") return toJalali(value);
  if (column.format === "datetime") return toJalaliDateTime(value);
  if (column.format === "score") return score(value);
  if (column.format === "percent") return `${faNumber(value)}٪`;
  if (column.format === "bool") return value ? "فعال" : "غیرفعال";
  return value === null || value === undefined || value === "" ? "—" : value;
}

export function ResourcePage({ config }: { config: ResourceConfig }) {
  const toast = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [form, setForm] = useState<Record<string, any> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pageSize = 15;

  const filterKey = JSON.stringify(filters);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = queryString({ page, pageSize, q: query, ...filters, ...(config.fixedQuery || {}) });
      const payload = await api<Paged<any>>(`/${config.endpoint}${qs}`);
      setRows(payload.items);
      setTotal(payload.total ?? payload.items.length);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [config, page, query, filterKey]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const body: Record<string, any> = {};
      for (const field of config.fields) {
        if (form[field.key] === undefined) continue;
        if ((field.key === "password" || field.key === "admin_password") && !form[field.key]) continue;
        body[field.key] = form[field.key];
      }
      if (form.id) await api(`/${config.endpoint}/${form.id}`, { method: "PATCH", body });
      else await api(`/${config.endpoint}`, { method: "POST", body });
      toast.push("با موفقیت ذخیره شد.");
      setForm(null);
      load();
    } catch (err) {
      toast.push((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: any) => {
    if (!window.confirm("از حذف این رکورد مطمئن هستید؟")) return;
    try {
      await api(`/${config.endpoint}/${row.id}`, { method: "DELETE" });
      toast.push("رکورد حذف شد.");
      load();
    } catch (err) {
      toast.push((err as Error).message, "error");
    }
  };

  const editable = config.canWrite !== false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">{config.title}</h1>
          {config.description ? <p className="text-xs text-muted">{config.description}</p> : null}
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv(
                `${config.endpoint}.csv`,
                config.columns.map((column) => column.label),
                rows.map((row) => config.columns.map((column) => cellValue(row, column))),
              )
            }
          >
            خروجی CSV
          </Button>
          {editable ? <Button size="sm" onClick={() => setForm({})}>افزودن</Button> : null}
        </div>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3 dark:border-slate-800">
          <Input
            placeholder="جستجو..."
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            className="h-9 w-full sm:w-64"
          />
          {(config.filters || []).map((filter) => (
            <Select
              key={filter.key}
              value={filters[filter.key] || ""}
              onChange={(event) => {
                setFilters((prev) => ({ ...prev, [filter.key]: event.target.value }));
                setPage(1);
              }}
              className="h-9"
            >
              <option value="">{filter.label}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          ))}
        </div>

        {loading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-9 w-full" />)}
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-red-600">{error}</div>
        ) : rows.length === 0 ? (
          <Empty title="رکوردی یافت نشد." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50/70 dark:bg-slate-800/50">
                <tr>
                  {config.columns.map((column) => (
                    <th key={column.key} className="whitespace-nowrap px-3 py-2 text-right text-[11px] font-medium text-muted">
                      {column.label}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-line dark:border-slate-800">
                    {config.columns.map((column) => (
                      <td key={column.key} className="whitespace-nowrap px-3 py-2.5 text-xs">{cellValue(row, column)}</td>
                    ))}
                    <td className="px-3 py-2 text-left">
                      {editable ? (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setForm(row)}>ویرایش</Button>
                          {config.deletable ? (
                            <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(row)}>حذف</Button>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />
      </Card>

      <Modal
        open={form !== null}
        title={form?.id ? `ویرایش ${config.title}` : `افزودن ${config.title}`}
        onClose={() => setForm(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>انصراف</Button>
            <Button onClick={save} disabled={saving}>{saving ? "در حال ذخیره..." : "ذخیره"}</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {config.fields.map((field) => (
            <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
              <Field label={field.label} hint={field.hint}>
                {field.type === "select" ? (
                  <Select
                    value={form?.[field.key] ?? ""}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    className="w-full"
                  >
                    <option value="">انتخاب کنید</option>
                    {(field.options || []).map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </Select>
                ) : field.type === "textarea" ? (
                  <Textarea
                    value={form?.[field.key] ?? ""}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                  />
                ) : field.type === "checkbox" ? (
                  <input
                    type="checkbox"
                    checked={Boolean(form?.[field.key])}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.checked })}
                    className="h-5 w-5 rounded border-line"
                  />
                ) : (
                  <Input
                    type={field.type === "number" ? "number" : field.type === "date" ? "date" : field.type === "password" ? "password" : "text"}
                    value={form?.[field.key] ?? ""}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                  />
                )}
              </Field>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
