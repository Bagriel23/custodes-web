import { BookOpen } from "lucide-react";
import "./archived-mission.css";

const participants = ["Belisário", "Thrór", "Rogier"];
const reward = 150;

export function ArchivedMissionReport() {
  return (
    <section className="archive-ledger" aria-labelledby="archive-ledger-heading">
      <div className="archive-ledger-heading">
        <h3 id="archive-ledger-heading"><BookOpen aria-hidden="true" />Relatório da sessão</h3>
        <time dateTime="2026-11-26">26 de novembro de 2026</time>
      </div>
      <table>
        <caption>Recompensas registradas por Mestre Souza</caption>
        <thead><tr><th scope="col">Aventureiro</th><th scope="col">Recompensa</th></tr></thead>
        <tbody>{participants.map(name => (
          <tr key={name}><th scope="row">{name}</th><td>{reward} PO</td></tr>
        ))}</tbody>
        <tfoot><tr><th scope="row">Total da sessão</th><td>{participants.length * reward} PO</td></tr></tfoot>
      </table>
      <p>Missão encerrada. Este registro preserva as recompensas da época e não gera novos créditos.</p>
    </section>
  );
}
