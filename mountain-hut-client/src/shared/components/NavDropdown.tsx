import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { useLocation } from "react-router";

type NavDropdownProps = {
  /** accessible name of the toggle button */
  label: string;
  /** what the button shows; gets whether the menu is open (e.g. to turn the chevron) */
  button: (isOpen: boolean) => ReactNode;
  buttonClassName: string;
  menuClassName: string;
  /** the menu content; clickable entries need role="menuitem" */
  children: ReactNode;
};

// MH-238: one dropdown for the navbar. A click outside, Escape, a click on an item
// and a route change all close it.
export default function NavDropdown({ label, button, buttonClassName, menuClassName, children }: NavDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // close when the page changes (state adjusted during render, no extra effect)
  const { pathname } = useLocation();
  const [openedOn, setOpenedOn] = useState(pathname);
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setIsOpen(false);
  }

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // a click on any menu item (link or button) closes the menu
  function handleMenuClick(event: ReactMouseEvent<HTMLDivElement>) {
    if ((event.target as Element).closest('[role="menuitem"]')) {
      setIsOpen(false);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={buttonClassName}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={label}
      >
        {button(isOpen)}
      </button>

      {isOpen && (
        <div role="menu" aria-orientation="vertical" aria-label={label} onClick={handleMenuClick} className={menuClassName}>
          {children}
        </div>
      )}
    </div>
  );
}
