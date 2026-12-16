export default function SearchBox({ value, onChange, placeholder = "Search..." }) {
  return (
    <div className="search-box-wrapper">
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="search-box-input"
      />
    </div>
  );
}
