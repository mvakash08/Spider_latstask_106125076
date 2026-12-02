// Turns every thrown error into a consistent JSON response.
import multer from 'multer';

export function notFoundHandler(req, res) {
  res.status(404).json({ message: 'Route not found.' });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Each file must be 5 MB or smaller.' : `Upload rejected: ${err.message}.`;
    return res.status(400).json({ message });
  }
  if (err.name === 'VersionError') {
    return res.status(409).json({ message: 'This application was just updated by someone else. Reload and try again.' });
  }
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: 'Some of the submitted data is invalid.' });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  // Internal details are never sent to the client.
  res.status(status).json({ message: status >= 500 ? 'Something went wrong on the server.' : err.message });
}
