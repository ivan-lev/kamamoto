import { Router } from 'express';
import { letters } from '../controllers/letters';
import { optionalAuth } from '../middlewares/auth';
import { fileIdValidator, fileValidator } from '../middlewares/validators/fileValidator';

const letterRouter = Router();

letterRouter.get('/', optionalAuth, letters.getLetters);
letterRouter.post('/', fileValidator, letters.createLetter);
letterRouter.patch('/:id', fileIdValidator, fileValidator, letters.updateLetter);
letterRouter.delete('/:id', fileIdValidator, letters.deleteLetter);

export default letterRouter;
