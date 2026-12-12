import { Router } from 'express';
import { files } from '../controllers/files';
import { optionalAuth } from '../middlewares/auth';
import { fileIdValidator, fileValidator } from '../middlewares/validators/fileValidator';

const fileRouter = Router();

fileRouter.get('/', optionalAuth, files.getFiles);
fileRouter.post('/', fileValidator, files.createFile);
fileRouter.patch('/:id', fileIdValidator, fileValidator, files.updateFile);
fileRouter.delete('/:id', fileIdValidator, files.deleteFile);

export default fileRouter;
