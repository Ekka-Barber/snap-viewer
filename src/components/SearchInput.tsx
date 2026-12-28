import { useRef, useState } from "react";
import { AtSign, Search, X } from "lucide-react";
import { normalizeUsername } from "@/utils/storyApi";

interface SearchInputProps {
  onSearch: (username: string) => void;
  compact: boolean;
}

export default function SearchInput({ onSearch, compact }: SearchInputProps) {
  const [invalid, setInvalid] = useState(false);
  const [value, setValue] = useState("");
  const field = useRef<HTMLInputElement>(null);
  return (
    <form role="search" onSubmit={event => {
      event.preventDefault();
      const name = normalizeUsername(value);
      setInvalid(!name);
      if (!name) {
        field.current?.focus();
        return;
      }
      field.current?.blur();
      setValue("");
      onSearch(name);
    }}>
      <label htmlFor="username" className="sr-only">Snapchat username or profile link</label>
      <div className="search">
        <div className="search-field">
          <AtSign aria-hidden size={22} />
          <input id="username" ref={field} name="username" value={value}
            placeholder={compact ? "Username or link" : "Username or profile link"} autoComplete="off"
            autoCorrect="off" spellCheck={false} autoCapitalize="none" enterKeyHint="search"
            maxLength={500} aria-invalid={invalid} aria-describedby={invalid ? "invalid" : undefined}
            onChange={event => {
              setInvalid(false);
              setValue(event.target.value);
            }} />
          {value && <button type="button" aria-label="Clear search" onClick={() => {
            setValue("");
            setInvalid(false);
            field.current?.focus();
          }}><X size={19} /></button>}
        </div>
        <button className="primary" type="submit">
          {compact && <Search size={20} aria-hidden />}
          <span>Search</span>
        </button>
      </div>
      {invalid && <p id="invalid" role="alert">Enter a Snapchat username or a public profile link.</p>}
    </form>
  );
}
