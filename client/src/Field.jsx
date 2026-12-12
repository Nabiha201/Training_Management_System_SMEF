export default function Field({ label, name, error, options, textarea, col = 'col-md-6', optional, ...props }) {
  const common = { id: name, name, required: !optional, ...props };
  const state = error ? ' is-invalid' : '';
  return (
    <div className={col}>
      <label className="form-label" htmlFor={name}>{label}{!optional && <span className="req"> *</span>}</label>
      {options ? (
        <select className={`form-select${state}`} {...common} defaultValue="">
          <option value="" disabled>Select…</option>
          {options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : textarea ? <textarea className={`form-control${state}`} rows="2" {...common} />
        : <input className={`form-control${state}`} {...common} />}
      {error && <div className="invalid-feedback">{error}</div>}
    </div>
  );
}
