// Adds thousands separators to the whole-number part only (1234.5 -> "1,234.5").
export function numberWithCommas(x) {
    const [whole, fraction] = x.toString().split(".");
    const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return fraction === undefined ? withCommas : `${withCommas}.${fraction}`;
}
