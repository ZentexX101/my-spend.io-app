import BudgetEntry from "@/components/Budget/BudgetEntry";
// Budget setup/edit draft is initialized only after the lightweight entry shell.
const loadSetup = () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@/components/Budget/BudgetSetupScreen").default;
export default function BudgetSetup() {
  return <BudgetEntry setup load={loadSetup} />;
}
