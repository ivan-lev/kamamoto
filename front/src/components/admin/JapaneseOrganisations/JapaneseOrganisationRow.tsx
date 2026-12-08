import type { Dispatch, SetStateAction } from 'react';
import type { JapaneseOrganisation, JapaneseOrganisationSection } from '@/types/japaneseOrganisation';
import { useDispatch } from 'react-redux';
import {
	setIsExistingJapaneseOrganisationEdited,
	setJapaneseOrganisationToEdit,
	updateJapaneseOrganisation,
} from '@/slices/admin/japaneseOrganisations';
import { api } from '@/utils/api/api';
import { storage } from '@/utils/storage';
import { STORAGE_KEYS } from '@/variables/variables';

interface Props {
	section: JapaneseOrganisationSection;
	organisation: JapaneseOrganisation;
	setShowModal: Dispatch<SetStateAction<boolean>>;
}

// Строка записи в таблице админки
export default function JapaneseOrganisationRow({ section, organisation, setShowModal }: Props) {
	const dispatch = useDispatch();

	function handleSetOrganisationToEdit(data: JapaneseOrganisation) {
		dispatch(setIsExistingJapaneseOrganisationEdited(true));
		dispatch(setJapaneseOrganisationToEdit(data));
		setShowModal(true);
	}

	async function toggleShowOrganisation() {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (token) {
			try {
				const response = await api.japaneseOrganisations.updateJapaneseOrganisation(
					token,
					section,
					{ ...organisation, showArticle: !organisation.showArticle },
					organisation.id,
				);
				dispatch(updateJapaneseOrganisation(response));
			}
			catch (error) {
				console.error(error);
			}
		}
	}

	return (
		<div className="table__row">
			<span className="table__cell table__cell--span-4">{ organisation.title }</span>
			<span className="table__cell table__cell--span-3">{ organisation.id }</span>

			<span className="table__cell table__cell--span-3">{ organisation.kanji }</span>
			<div className="table__cell table__cell--centered">
				<button
					className={ `checkbox-label checkbox-label--small ${organisation.showArticle ? 'checkbox-label--checked' : ''} ` }
					onClick={ toggleShowOrganisation }
				>
				</button>
			</div>
			<div className="table__cell table__cell--centered">
				<button
					className="table__button table__button--edit"
					onClick={ () => handleSetOrganisationToEdit(organisation) }
				>
				</button>
			</div>
		</div>
	);
}
