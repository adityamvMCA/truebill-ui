import { useCallback } from "react";
import { useNavigate } from "react-router-dom";



import routes from "../../../config/routes";
import OutstandingReport from "./OutstandingReport";

export default function OutstandingPage() {
  const navigate = useNavigate();

  const handleOpenDocument = useCallback(
    (row) => {
      if (!row?.documentNumber) return;
      if (row.kind === "supplier") {
        navigate(
          routes.purchase.viewInvoice.replace(
            ":id",
            encodeURIComponent(row.documentNumber),
          ),
        );
      } else if (row.kind === "customer") {
        navigate(
          routes.sales.viewInvoice.replace(
            ":invoiceNumber",
            encodeURIComponent(row.documentNumber),
          ),
        );
      }
    },
    [navigate],
  );

  return (
    <OutstandingReport
      initialKind="supplier"
      onOpenDocument={handleOpenDocument}
    />
  );
}