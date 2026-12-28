/** « ZIYAD » → « Ziyad », « MOHAMED AMINE » → « Mohamed Amine », « jean-pierre » → « Jean-Pierre ». */
export function displayName(name) {
  return (name || "")
    .trim()
    .toLocaleLowerCase("fr-FR")
    .replace(/(^|[\s-])(\S)/g, (_, gap, letter) => gap + letter.toLocaleUpperCase("fr-FR"));
}

/** Prénom et nom d'un compte, chacun mis en forme pour l'affichage. */
export function fullName(firstName, lastName) {
  return [displayName(firstName), displayName(lastName)].filter(Boolean).join(" ");
}
