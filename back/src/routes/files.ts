import { Router } from 'express';
import { files } from '../controllers/files';
import { optionalAuth } from '../middlewares/auth';
import { downloadFileValidator, fileIdValidator, fileListValidator } from '../middlewares/validators/fileValidator';

const fileRouter = Router();

fileRouter.get('/', optionalAuth, fileListValidator, files.getFiles);
fileRouter.post('/', downloadFileValidator, files.createFile);
fileRouter.patch('/:id', fileIdValidator, downloadFileValidator, files.updateFile);
fileRouter.delete('/:id', fileIdValidator, files.deleteFile);

export default fileRouter;
