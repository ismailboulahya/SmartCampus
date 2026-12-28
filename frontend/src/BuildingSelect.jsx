const buildings = ["A", "B", "C", "D", "E", "F", "G"];

export default function BuildingSelect({ value, onChange, required = false }) {
  return (
    <label>Bâtiment
      <select name="batiment" required={required} value={value} onChange={e => onChange(e.target.value)}>
        <option value="" disabled={required}>{required ? "Choisir un bâtiment" : "Tous les bâtiments"}</option>
        {buildings.map(letter => <option key={letter} value={letter}>{letter}</option>)}
      </select>
    </label>
  );
}
