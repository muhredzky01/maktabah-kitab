export function handlePdfJsRejection(error, fileName, onMalformedPdf) {
  if (
    error?.name !== "FormatError" ||
    error.message !== "Command token too long: 128" ||
    !fileName
  ) {
    return false;
  }

  onMalformedPdf(fileName);
  return true;
}
