"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { StatusDot } from "@/components/shared/status-dot";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
import { lamportsToSol } from "@/services/veritally-api";

type Filter = "all" | "active" | "settled";
const filters: Filter[] = ["all", "active", "settled"];

export function RentalLedger() {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const { rentals, activeRentalId, setActiveRentalId } = useInspection();
  const { locale, t } = useI18n();

  const filterLabel: Record<Filter, string> = {
    all: t("All", "Todos"),
    active: t("Active", "Activos"),
    settled: t("Settled", "Liquidados"),
  };

  const normalizedQuery = query.trim().toLowerCase();
  const rows = rentals.filter((rental) => {
    const settled = rental.status.toLowerCase() === "settled";
    const matchesFilter = filter === "all" || (filter === "settled" ? settled : !settled);
    const matchesQuery =
      normalizedQuery.length === 0 ||
      [rental.vehicle, rental.plate, rental.id].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      );
    return matchesFilter && matchesQuery;
  });

  return (
    <div className="ledger">
      <div className="ledger-controls">
        <div className="ledger-filters" role="group" aria-label={t("Filter rentals", "Filtrar alquileres")}>
          {filters.map((item) => (
            <button
              key={item}
              type="button"
              className={filter === item ? "filter-chip active" : "filter-chip"}
              onClick={() => setFilter(item)}
              aria-pressed={filter === item}
            >
              {filterLabel[item]}
            </button>
          ))}
        </div>
        <label className="ledger-search">
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">{t("Search rental", "Buscar alquiler")}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("ID, plate, driver…", "ID, patente, conductor…")}
          />
        </label>
      </div>

      <div className="ledger-scroll">
        <table className="ledger-table">
          <thead>
            <tr>
              <th scope="col">{t("Rental", "Alquiler")}</th>
              <th scope="col">{t("Unit", "Unidad")}</th>
              <th scope="col">{t("Created", "Creado")}</th>
              <th scope="col">{t("PDA address", "Dirección PDA")}</th>
              <th scope="col">{t("Deposit", "Depósito")}</th>
              <th scope="col">{t("Status", "Estado")}</th>
              <th scope="col">{t("Transaction", "Transacción")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((rental) => {
              const settled = rental.status.toLowerCase() === "settled";
              return (
              <tr key={rental.id}>
                <td><button type="button" className="mini-button mono" aria-pressed={activeRentalId === rental.id} onClick={() => setActiveRentalId(rental.id)}>{rental.id}</button></td>
                <td>
                  <span className="ledger-vehicle">{rental.vehicle}</span>
                  <span className="ledger-code mono">{rental.plate}</span>
                </td>
                <td>{new Date(rental.createdAt).toLocaleString(locale)}</td>
                <td className="mono">{rental.pdaAddress ?? "—"}</td>
                <td className="mono">{lamportsToSol(rental.depositLamports)} SOL</td>
                <td>
                  <span className={settled ? "row-state" : "row-state warning"}>
                    <StatusDot tone={settled ? "green" : "blue"} />
                    {rental.status}
                  </span>
                </td>
                <td className="mono">{rental.txSignature ?? "—"}</td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {rows.length === 0 && (
        <p className="ledger-empty" role="status">
          {t("No saved rentals from confirmed backend calls match the filter.", "No hay alquileres guardados de llamadas confirmadas al backend que coincidan con el filtro.")}
        </p>
      )}
    </div>
  );
}
