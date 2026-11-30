# CALENDARIO DI GOVERNANCE — primo trimestre di mainnet
*Bozza dell'11 settembre 2026. Ogni proposta è scritta come SCENARIO
prima di esistere: target, calldata, esito atteso, cosa vede la
sentinella, cosa succede se. Nessuna proposta parte prima che quella
che la abilita sia eseguita. Ciclo per proposta: 5 giorni di voto +
7 di timelock = ~13 giorni (queue ed execute manuali, da chiunque).*

Legenda indirizzi (mainnet, chainId 56, deploy del 29 settembre 2026 —
docs/MAINNET_LAUNCH_RECORD.md):
```
TOKEN     DaimonV2 proxy        0x160864F9945C52063A7c9f5dcd57C0C89eacbE6a
TIMELOCK  treasury              0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891
GOVERNOR                        0x1397a7d25595B718BE6FEEDd42ed5E60F66E16De
STAKING                         0xBb596e7308D6C5AED55cEC597D372840Cbe575b1
MIGRATION                       0x76368b60514b145617385847aCFF7b7EA9764725
DEAD      0x000000000000000000000000000000000000dEaD
```

---

## G1 — La quota (UNA proposta)

**Perché**: da questo momento il 40% della quota marketing delle fee
si accumula nel Timelock. Prima nulla entra nella treasury dalle fee.
La destinazione non si vota: `marketingWallet` è il Timelock dal
deploy (impostato in fase 1 all'indirizzo predetto del Timelock, la
stessa predizione della treasury della Migration; fase 2 e verifica
post-broadcast lo confermano). Resta da votare solo la quota.

```
G1   target TOKEN   setStakingRewardShareBps(600)
```

**Stato al 2026-11-29: ESEGUITA** (proposta id 0). Tempi reali, UTC:
creata il 2026-11-16 alle 12:00:17 (blocco 133923857); voto dal
2026-11-17 12:00:17 al 2026-11-22 12:00:17; in coda il 2026-11-22 alle
15:16:14 (blocco 135101474), quindi eseguibile dal 2026-11-29
15:16:14; eseguita il 2026-11-29 alle 15:19:20 (blocco 136445255).
`stakingRewardShareBps()` è 600 e `state(0)` è Executed (letti al
blocco 136604722). A quel blocco il saldo BNB del Timelock è 0: i
primi BNB arrivano alla prima conversione delle fee successiva
all'esecuzione. Transazioni ed eventi in `docs/G1_PROPOSAL.md`. I
paragrafi che seguono restano come scritti prima dell'esecuzione.

**Data** (stato al 2026-10-29, blocco 130515281): proposta creata
lunedì 2026-11-16 alle 12:00 UTC (snapshot = il blocco precedente a
quello della propose: gli stake vanno minati prima); voto dal
2026-11-17 12:00 al 2026-11-22 12:00 UTC; esecuzione al più presto il
2026-11-29 12:00:01 UTC. Dettagli in `docs/G1_PROPOSAL.md`.

**Esito atteso**: `stakingRewardShareBps() == 600`;
`marketingWallet() == TIMELOCK` (invariato dal deploy); alla prima
conversione delle fee successiva all'esecuzione (non necessariamente il
giorno stesso: l'inventario fee del token è 0.168 B DMN al blocco
130515281, sotto la soglia di 0.2 B, quindi il poke post-esecuzione
oggi non è garantito) BNB entrano nel Timelock: il ramo marketing
versa 60% allo staking e 40% al Timelock (evento Transfer BNB interno
/ saldo del Timelock che sale). È la prima esecuzione reale del ramo
marketing verso il Timelock — da provare su Chapel prima.

**Sentinella**: un `ProposalCreated` (NOTIFICATION, calldata
decodificata); G1 è URGENT alla creazione per costruzione (tocca
`stakingRewardShareBps`) — atteso, si conferma a mano;
`ParamsUpdated("stakingRewardShareBps", 600)` all'esecuzione. DOPO G1:
l'invariante "marketing wallet inbound = URGENT" si INVERTE (entrate
attese sul Timelock); resta URGENT qualsiasi uscita dal Timelock non
abbinata a proposta eseguita.
→ aggiornare config del bot lo stesso giorno.

**Cosa succede se**: Guardian può cancellare entro i 7 giorni se il
pubblico solleva un'obiezione fondata.

---

## G1b — Taratura del chunk di conversione (dopo i primi poke reali)

**Perché** (finding 2b, 14/9): il fee-swap converte un chunk fisso di
0,2 mld DMN per blocco; sulla pool di lancio dimensionata al cap
(~4,8 mld) è il 4% della riserva e muove il prezzo di ~7,8% a ogni
poke (5,9% a 3 BNB). Decisione: (a) accettare al lancio — a volumi
iniziali i poke sono rari; (b) tarare via governance con i numeri
reali dei primi poke letti dalla sentinella.

    G1b  target TOKEN   setMinimumTokensBeforeSwap(X)   X da decidere
                                                        sui dati (es.
                                                        0,05 mld →
                                                        ~2% per poke)

**Sentinella**: ParamsUpdated("minimumTokensBeforeSwap") — notifica,
non urgente. **Cosa succede se** troppo piccolo → più poke, più gas
per chi li fa, stesso volume convertito: nessun rischio di fondi.

---

## G2 — Esenzione fee della treasury

**Perché**: il Timelock non è fee-exempt; ogni DMN che ne esce
(burn di continuità, liquidità, pagamenti) pagherebbe il 4%.
Prerequisito di qualsiasi uscita di DMN.

```
G2   target TOKEN   excludeFromFee(TIMELOCK, true)
```

**Esito atteso**: `isExcludedFromFee(TIMELOCK) == true`.
**Sentinella**: `ExcludedFromFeeSet(TIMELOCK, true)` — URGENT per
tassonomia (cambio esenzioni): atteso, si conferma.
**Cosa succede se**: nessun rischio di fondi; unica conseguenza di
un'omissione è un burn inesatto in G4.

---

## G3 — Primo deposito (piccolo, in un posto solo)

**Perché**: il capitale comincia a lavorare; si prova la meccanica
con un importo che non conta.

```
G3   target vBNB (Venus)   mint()   value = X BNB   (X piccolo)
     oppure
G3'  target StakeHub       delegate(VALIDATORE, false)   value = X BNB
```

DECISO (8/9): Venus per primo — reversibile in un ciclo, senza
unbonding, una chiamata sola: è il collaudo del metodo. La delega ai
validatori come seconda tranche, per diversificare. Nessun approve
necessario (BNB nativo). Importo: una frazione del saldo, definita
nella proposta.

**Esito atteso**: saldo BNB del Timelock −X; vBNB (o credito di
delega) nel Timelock +X.
**Sentinella**: `CallScheduled` con `value` (NOTIFICATION + ETA);
all'esecuzione, USCITA dal Timelock abbinata alla proposta →
NOTIFICATION (non URGENT).
**Cosa succede se**: mercato Venus al tetto di deposito → revert,
si rifà; validatore in slashing → perdita parziale: per questo
piccolo e diversificato dopo.

---

## G4 — Il burn di continuità (dopo lo sweep)

**Prerequisiti**: finestra di migrazione chiusa (scadenza effettiva,
credito di pausa incluso) → `sweepUnclaimed()` eseguito (proposta a
sé, governance-only) → G2 eseguita.

```
G4a  target MIGRATION  sweepUnclaimed()            porta in treasury i DMN
                                                    non riscattati: i 427 mld
                                                    del progetto meno la sola
                                                    quota della liquidità
                                                    iniziale (vedi sotto),
                                                    l'equivalente del dead di
                                                    DMX, e quelli dei
                                                    non-migranti
G4b  target TOKEN      transfer(DEAD, X)           X = saldo del dead
                                                    address di DMX al
                                                    blocco N dichiarato
                                                    (DECISO 8/9: saldo
                                                    al blocco, reflection
                                                    incluse — verificabile
                                                    in 10 secondi)
poi, permissionless, chiunque: burnDeadBalanceToFloor()
```

I wallet del progetto riscattano SOLO la quota della liquidità
iniziale, prima che si apra la finestra di migrazione (passo 5a del
lancio, CHECKLIST_MAINNET), e i token LP di quella liquidità vanno al
Timelock in una transazione pubblicata (passo 6). Tutto il resto
arriva in treasury con lo sweep di G4a e non vota.

**Esito atteso**: `balanceOf(DEAD)` +X, poi `totalSupply()` −X
(fino al floor). La supply di DMN riparte da dove DMX si era fermato.
**Sentinella**: uscita DMN dal Timelock abbinata a proposta →
NOTIFICATION; nessun evento di fee (G2 attiva).
**Cosa succede se**: pausa d'emergenza attiva → `burnDeadBalanceToFloor`
sospesa fino a 14 giorni, poi si chiama; X sopra il burnable → brucia
fino al floor, il resto resta al dead (esplicito nel codice).

---

## G5 — Il primo budget dell'entità

**Prerequisito**: entità costituita, indirizzo pubblicato.

```
G5   target ENTITÀ   (trasferimento BNB)   value = budget votato
     oppure BTCB.transfer(ENTITÀ, X)
```

**Esito atteso**: pagamento per lavoro svolto (opinion, audit del
modulo). Rendicontato dall'entità in pubblico.
**Sentinella**: uscita abbinata a proposta → NOTIFICATION.
**Cosa succede se**: destinatario diverso dall'indirizzo pubblicato →
il pubblico e il guardian hanno 7 giorni per fermarla.

Decisione del 12/9: l'entità è tra le ultime cose — fino ad allora la
treasury accumula intoccata e i costi di deploy e audit restano
personali, documentati per rimborso futuro.

---

## G4c — La vecchia pool DMX, a finestra chiusa

I token LP della pool DMX sono dell'owner (0xF8EC). Alla chiusura
della migrazione (annunciata con data): ritiro della vecchia pool →
i BNB vanno alla TREASURY (non nella pool DMN direttamente: l'owner
non è esente e incontrerebbe il cap di 5 mld e il #17) → la treasury
aggiunge liquidità DMN/WBNB per proposta con i propri DMN dello
sweep, senza cap (GOVERNANCE_ROLE), LP nel Timelock. Tutto ciò che
era in DMX finisce in DMN e nel protocollo.

---

## G6+ — Conversioni verso 20/40/40 (a tranche)

Ogni conversione BNB→BTCB o BNB→XAUt è una proposta con importo,
pool, e limite di slippage dichiarati; approve per l'importo esatto
nella stessa sequenza (pattern F2). Prima le pool più profonde
(BTCB/WBNB), XAUt a tranche piccole finché la liquidità su BSC resta
sottile. Nessuna conversione prima che il modulo Fase 2 esista, salvo
tranche di prova.

---

## Scenario W — la proposta che non abbiamo fatto noi

Numeri (relativi): team ~140 mld DMX personali vs top holder terzo
76,9 mld → 1,8:1 a favore del team a parità di lock; resto dei terzi
~237 mld, community unita; i 427 mld del progetto vanno in treasury
via sweep e non votano. Da solo non batte il team, ma raggiunge il
quorum (10% del potere stakato) da solo: una sua proposta PASSA se
nessuno vota No.

```
Difesa 1  il team vota su OGNI proposta, sempre, esplicitamente
          (la NOTIFICATION di ProposalCreated avvia il voto entro
          le 24 ore; scadenza: 5 giorni)
Difesa 2  se passa comunque: il guardian cancella l'operazione in
          coda (7 giorni di finestra, 36 mesi di mandato)
Difesa 3  il team staka al lancio a 365 giorni per intero: il potere
          non decade, il peso resta
```

**Cosa succede se**: proposte in serie per stancare → ciascuna va
votata No; il guardian resta l'ultima rete. Coalizione di terzi
sopra il team → l'unica difesa strutturale è il vantaggio temporale
dello staking; da monitorare ogni trimestre (quota di voto del team
vs resto, dallo snapshot delle proposte).
Da provare nel drill su Chapel: proposta "ostile" da staker3 che
passa perché nessuno vota → guardian cancella in coda.

## Regole trasversali

- Ogni proposta pubblicata con: perché, calldata decodificata,
  esito atteso, rischi. Mai una calldata che nessuno ha letto.
- Deadline e minimi dentro le calldata scritti per sopravvivere
  ai 13 giorni di attesa.
- Una proposta per ciclo salvo coppie inscindibili (G4).
- La sentinella conferma ogni esito; il journal registra ogni
  proposta come la campagna Chapel.
- La politica della treasury va pubblicata PRIMA di G1.
