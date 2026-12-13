import type { RootState } from '@/slices/admin';
import type { ExhibitAdmin } from '@/types/exhibitType';
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setExhibits, setExhibitToEdit, setIsExistingExhibitEdited } from '@/slices/admin/exhibits';
import { api } from '@/utils/api/api';
import { getErrorMessage } from '@/utils/api/api.common';
import { storage } from '@/utils/storage';
import { STORAGE_KEYS } from '@/variables/variables';

interface Props {
	exhibit: ExhibitAdmin;
	setShowModal: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function ExhibitsListRow({ exhibit, setShowModal }: Props) {
	const dispatch = useDispatch();
	const [errorMessage, setErrorMessage] = useState('');

	const exhibits = useSelector((state: RootState) => state.exhibits.exhibits);

	function handleSetExhibitToEdit(data: ExhibitAdmin) {
		dispatch(setIsExistingExhibitEdited(true));
		dispatch(setExhibitToEdit(data));
		setShowModal(true);
	}

	async function toggleExhibitActiveState(exhibit: ExhibitAdmin) {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;
		setErrorMessage('');
		try {
			const response = await api.exhibits.toggleExhibitActiveState(token, { ...exhibit, isActive: !exhibit.isActive });

			const newExhibitsList = exhibits.map((exhibit) => {
				return response.id !== exhibit.id
					? exhibit
					: response;
			});
			dispatch(setExhibits(newExhibitsList));
		}
		catch (error) {
			setErrorMessage(getErrorMessage(error));
		};
	}

	return (
		<div className="table__row" key={ exhibit.id }>
			<span className="table__cell">{ exhibit.id }</span>
			<span className="table__cell table__cell--span-5">
				{ exhibit.category
					? <a className="link" target="_blank" href={ `/collection/${exhibit.category.name}/${exhibit.id}` }>{ exhibit.name }</a>
					: exhibit.name }
				{ errorMessage && <span role="alert">{ errorMessage }</span> }
			</span>
			<span className="table__cell table__cell--span-2">{ exhibit.category?.title || 'Не выбрана' }</span>
			<span className="table__cell table__cell--span-2">{ exhibit.style?.title || 'Не выбран' }</span>
			<div className="table__cell table__cell--centered">
				<button
					className="table__button table__button--edit"
					onClick={ () => handleSetExhibitToEdit(exhibit) }
				>
				</button>
			</div>
			<div className="form__row form__row-1">
				<label className={ `checkbox-label checkbox-label--small ${exhibit.isActive ? 'checkbox-label--checked' : ''} ` }>
					<input
						className="checkbox-input"
						type="checkbox"
						checked={ exhibit.isActive }
						name="isActive"
						onChange={ () => toggleExhibitActiveState(exhibit) }
					/>
				</label>
			</div>
		</div>
	);
}
