import React from "react";
import { LockKeyhole, ArrowRight } from "lucide-react";
import Avatar from "./Avatar";
export default function ProfilePicker({ people, selected, onPick, busy }) {
  return (
    <div className="profile-picker">
      {people.map((person) => (
        <button
          key={person.id}
          disabled={busy}
          className={selected === person.id ? "selected" : ""}
          onClick={() => onPick(person)}
        >
          <Avatar p={person} people={people} />
          <span>
            <b>{person.name}</b>
            <small>
              {person.role === "admin"
                ? "Admin · authentification requise"
                : "User · accès direct"}
            </small>
          </span>
          {person.role === "admin" ? (
            <LockKeyhole size={17} />
          ) : (
            <ArrowRight size={17} />
          )}
        </button>
      ))}
    </div>
  );
}
