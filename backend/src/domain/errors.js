// A business rule was broken: the request was understood, but the current
// state does not allow it (e.g. editing a withdrawn mission). The HTTP layer
// turns it into 409 Conflict. Domain code never imports Express or the database.
export class DomainError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
