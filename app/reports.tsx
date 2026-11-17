// Opens Reports with a persistent header, tabs and footer.
import ReportsScreen from "@/components/Reports/ReportsScreen";
import { noteExpenseReportModuleEvaluated } from "@/utils/expenseReportEntryTiming";

noteExpenseReportModuleEvaluated("ReportsRoute");

export default function ReportsRoute() {
  return <ReportsScreen />;
}
