import {
  AlertTriangle,
  Check,
  LockKeyhole,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  StepForward,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

type Step = {
  title: string
  plain: string
  t1: string
  t2: string
  alice: boolean
  ben: boolean
  snapshotAlice: boolean
  snapshotBen: boolean
  t1Write?: 'alice'
  t2Write?: 'ben'
  t1Committed?: boolean
  t2Committed?: boolean
}

const solutionTimeline = [
  {
    label: '1',
    title: 'T1 wants Alice off',
    text: 'T1 updates Alice and locks the On-call rule row.',
    state: 'ok',
  },
  {
    label: '2',
    title: 'T2 wants Ben off',
    text: 'T2 also needs that same rule row, so it cannot commit silently.',
    state: 'wait',
  },
  {
    label: '3',
    title: 'Database checks again',
    text: 'After T1 commits, T2 sees Alice is already off and must retry or fail.',
    state: 'stop',
  },
]

const steps: Step[] = [
  {
    title: 'Start: the database has version 0',
    plain: 'Both rows are currently on call.',
    t1: 'Waiting',
    t2: 'Waiting',
    alice: true,
    ben: true,
    snapshotAlice: true,
    snapshotBen: true,
  },
  {
    title: 'Two transactions start at the same time',
    plain: 'Each transaction receives the same frozen picture: version 0.',
    t1: 'Starts and gets snapshot v0',
    t2: 'Starts and gets snapshot v0',
    alice: true,
    ben: true,
    snapshotAlice: true,
    snapshotBen: true,
  },
  {
    title: 'Both read from their snapshot',
    plain: 'Even though they run separately, they both see Alice and Ben as on call.',
    t1: 'Reads: Alice on, Ben on',
    t2: 'Reads: Alice on, Ben on',
    alice: true,
    ben: true,
    snapshotAlice: true,
    snapshotBen: true,
  },
  {
    title: 'Each writes a different row',
    plain: 'T1 turns Alice off. T2 turns Ben off. These changes are not committed yet.',
    t1: 'Plans: Alice off',
    t2: 'Plans: Ben off',
    alice: true,
    ben: true,
    snapshotAlice: true,
    snapshotBen: true,
    t1Write: 'alice',
    t2Write: 'ben',
  },
  {
    title: 'T1 commits',
    plain: 'Alice is now off call in the real database, but T2 still reads its old snapshot.',
    t1: 'Committed version 1',
    t2: 'Still sees snapshot v0',
    alice: false,
    ben: true,
    snapshotAlice: true,
    snapshotBen: true,
    t1Write: 'alice',
    t2Write: 'ben',
    t1Committed: true,
  },
  {
    title: 'T2 commits too',
    plain: 'T2 wrote a different row, so snapshot isolation allows the commit.',
    t1: 'Committed version 1',
    t2: 'Committed version 2',
    alice: false,
    ben: false,
    snapshotAlice: true,
    snapshotBen: true,
    t1Write: 'alice',
    t2Write: 'ben',
    t1Committed: true,
    t2Committed: true,
  },
  {
    title: 'Surprise: the rule is broken',
    plain: 'No single row had a write conflict, but together the transactions left nobody on call.',
    t1: 'Looked safe alone',
    t2: 'Looked safe alone',
    alice: false,
    ben: false,
    snapshotAlice: true,
    snapshotBen: true,
    t1Committed: true,
    t2Committed: true,
  },
]

function App() {
  const [index, setIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const step = steps[index]
  const progress = `${(index / (steps.length - 1)) * 100}%`
  const invariantHolds = step.alice || step.ben

  useEffect(() => {
    if (!isPlaying) return

    const timer = window.setTimeout(() => {
      setIndex((current) => {
        if (current === steps.length - 1) {
          setIsPlaying(false)
          return current
        }
        return current + 1
      })
    }, 1450)

    return () => window.clearTimeout(timer)
  }, [index, isPlaying])

  const explanation = useMemo(() => {
    if (index < 4) return 'Snapshot isolation means each transaction reads a stable old picture.'
    if (index < 6) return 'Commits only conflict when two transactions write the same row.'
    return 'Different-row writes can still break a rule that depends on multiple rows.'
  }, [index])

  const restart = () => {
    setIndex(0)
    setIsPlaying(false)
  }

  const next = () => {
    setIsPlaying(false)
    setIndex((current) => Math.min(current + 1, steps.length - 1))
  }

  return (
    <main className="app">
      <section className="intro">
        <div>
          <p className="eyebrow">Designing Data-Intensive Applications concept</p>
          <h1>Snapshot isolation, as a chart</h1>
          <p className="intro-text">
            Press start and watch two transactions make decisions from the same frozen database
            snapshot.
          </p>
        </div>

        <div className={invariantHolds ? 'rule-card ok' : 'rule-card danger'}>
          {invariantHolds ? <Check size={22} /> : <AlertTriangle size={22} />}
          <div>
            <span>Rule</span>
            <strong>At least one doctor must be on call</strong>
          </div>
        </div>
      </section>

      <section className="player">
        <div className="player-top">
          <div>
            <p className="step-count">Step {index + 1} of {steps.length}</p>
            <h2>{step.title}</h2>
            <p>{step.plain}</p>
          </div>

          <div className="actions">
            <button
              className="primary"
              onClick={() => {
                if (index === steps.length - 1 && !isPlaying) {
                  setIndex(0)
                }
                setIsPlaying((value) => !value)
              }}
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
              {isPlaying ? 'Pause' : index === steps.length - 1 ? 'Replay' : 'Start'}
            </button>
            <button onClick={next} disabled={index === steps.length - 1}>
              <StepForward size={20} />
              Step
            </button>
            <button onClick={restart}>
              <RotateCcw size={20} />
              Reset
            </button>
          </div>
        </div>

        <div className="progress-track">
          <span style={{ width: progress }} />
        </div>

        <div className="chart">
          <div className="lane-label">Transaction 1</div>
          <TransactionLane
            name="T1"
            color="green"
            message={step.t1}
            writeLabel={step.t1Write ? 'writes Alice off' : undefined}
            committed={step.t1Committed}
          />

          <div className="lane-label">Transaction 2</div>
          <TransactionLane
            name="T2"
            color="blue"
            message={step.t2}
            writeLabel={step.t2Write ? 'writes Ben off' : undefined}
            committed={step.t2Committed}
          />

          <div className="lane-label">Snapshot v0</div>
          <div className="snapshot-row">
            <PersonPill name="Alice" on={step.snapshotAlice} muted={index > 3} />
            <PersonPill name="Ben" on={step.snapshotBen} muted={index > 3} />
            <span className="snapshot-note">what both transactions keep seeing</span>
          </div>

          <div className="lane-label">Real database</div>
          <div className="database-row">
            <PersonPill name="Alice" on={step.alice} />
            <PersonPill name="Ben" on={step.ben} />
          </div>
        </div>

        <div className={invariantHolds ? 'takeaway' : 'takeaway danger'}>
          <strong>{invariantHolds ? explanation : 'This is write skew.'}</strong>
          <span>
            {invariantHolds
              ? 'The chart is still in a safe state.'
              : 'Both commits succeeded, but the combined result violates the rule.'}
          </span>
        </div>

        <section className="solution-panel" aria-labelledby="solution-title">
          <div className="solution-heading">
            <ShieldCheck size={22} />
            <div>
              <p className="step-count">The solution</p>
              <h3 id="solution-title">Make the shared rule part of the commit</h3>
            </div>
          </div>

          <div className="solution-grid">
            <div className="solution-card">
              <LockKeyhole size={20} />
              <strong>Simple mental model</strong>
              <span>
                Add one extra row called On-call rule. Before a doctor goes off call, the
                transaction must lock that row and check the rule again.
              </span>
            </div>
            <div className="solution-card">
              <Check size={20} />
              <strong>Practical fixes</strong>
              <span>
                Use serializable isolation, lock/check the whole on-call group, or update a shared
                guard row so only one transaction can commit first.
              </span>
            </div>
          </div>

          <div className="schema-example" aria-label="Simple database table example">
            <div className="schema-copy">
              <strong>Simple database shape</strong>
              <span>
                The doctor rows store who is on call. The shared rule row lives in the
                on_call_rule table. Every transaction must lock that row before turning a doctor
                off.
              </span>
            </div>

            <div className="table-grid">
              <MiniTable
                title="doctors"
                columns={['id', 'name', 'on_call']}
                rows={[
                  ['1', 'Alice', 'true'],
                  ['2', 'Ben', 'true'],
                ]}
              />
              <MiniTable
                title="on_call_rule"
                columns={['schedule_id', 'min_on_call']}
                rows={[['night-shift', '1']]}
                highlight
              />
            </div>

            <div className="implementation-box">
              <strong>What T1 and T2 do before commit</strong>
              <code>
                lock on_call_rule where schedule_id = night-shift; check doctors; update one
                doctor;
              </code>
            </div>
          </div>

          <div className="fix-timeline" aria-label="Fixed transaction timeline">
            {solutionTimeline.map((item) => (
              <div className={`fix-step ${item.state}`} key={item.label}>
                <div className="fix-dot">{item.label}</div>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </div>
              </div>
            ))}
          </div>

          <p className="solution-summary">
            In plain words: T1 and T2 are no longer changing only separate rows. They both must pass
            through the same rule row, so the database can notice the danger before both doctors go
            off call.
          </p>
        </section>
      </section>
    </main>
  )
}

function TransactionLane({
  name,
  color,
  message,
  writeLabel,
  committed,
}: {
  name: string
  color: 'green' | 'blue'
  message: string
  writeLabel?: string
  committed?: boolean
}) {
  return (
    <div className={`transaction-lane ${color}`}>
      <div className="tx-badge">{name}</div>
      <div className="tx-line" />
      <div className="tx-event">
        <strong>{message}</strong>
        {writeLabel && <span>{writeLabel}</span>}
      </div>
      {committed && <div className="commit-mark">commit ok</div>}
    </div>
  )
}

function PersonPill({ name, on, muted }: { name: string; on: boolean; muted?: boolean }) {
  return (
    <div className={`person-pill ${on ? 'on' : 'off'} ${muted ? 'muted' : ''}`}>
      <span>{name}</span>
      <strong>{on ? 'on call' : 'off call'}</strong>
    </div>
  )
}

function MiniTable({
  title,
  columns,
  rows,
  highlight,
}: {
  title: string
  columns: string[]
  rows: string[][]
  highlight?: boolean
}) {
  return (
    <div className={`mini-table ${highlight ? 'highlight' : ''}`}>
      <strong>{title}</strong>
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join('-')}>
              {row.map((cell) => (
                <td key={cell}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default App
