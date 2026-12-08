import type { ChangeEvent } from 'react';
import type { PendingImage } from '@/components/admin/shared/ImageDropzone/ImageDropzone';
import type { RootState } from '@/slices/admin';
import type { JapaneseOrganisation, JapaneseOrganisationSection } from '@/types/japaneseOrganisation';
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ImageDropzone from '@/components/admin/shared/ImageDropzone/ImageDropzone';
import RichTextEditor from '@/components/admin/shared/RichTextEditor/RichTextEditor';
import Button from '@/components/shared/Button';
import {
	clearJapaneseOrganisationForm,
	setJapaneseOrganisations,
	setJapaneseOrganisationToEdit,
} from '@/slices/admin/japaneseOrganisations';
import { api } from '@/utils/api/api';
import { getErrorMessage } from '@/utils/api/api.common';
import { storage } from '@/utils/storage';
import { PATHS, STORAGE_KEYS } from '@/variables/variables';

// Форматы — как в IMAGE_TARGETS на бэкенде (japanese-exhibitions / japanese-societies)
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/webp'];

interface Props {
	section: JapaneseOrganisationSection;
}

// Форма записи выставки или сообщества
export default function JapaneseOrganisationFormView({ section }: Props) {
	const [isFormDisabled, setIsFormDisabled] = useState<boolean>(false);
	const [showConfirmation, setShowConfirmation] = useState<boolean>(false);
	const [saveMessage, setSaveMessage] = useState<string>('');
	// картинка выбирается сразу, а загружается при сохранении — чтобы брошенные правки не оставляли файлов
	const [pendingImage, setPendingImage] = useState<PendingImage>();
	const dispatch = useDispatch();

	const organisationsList = useSelector((state: RootState) => state.japaneseOrganisations.list);
	const isExistingOrganisationEdited = useSelector((state: RootState) => state.japaneseOrganisations.isExistingOrganisationEdited);
	const organisationToEdit = useSelector((state: RootState) => state.japaneseOrganisations.organisationToEdit);

	const {
		id,
		title,
		kanji,
		image,
		description,
		showArticle,
	} = organisationToEdit;

	// id на момент открытия формы: по нему PATCH находит запись, даже если id сменили.
	// Форма живёт внутри Modal и монтируется заново при каждом открытии
	const initialId = useRef<string>(organisationToEdit.id);

	function handleChange(event: ChangeEvent<HTMLInputElement>) {
		const { name, value } = event.target;
		dispatch(setJapaneseOrganisationToEdit({ ...organisationToEdit, [name]: value }));
	};

	function handleCheckbox(event: ChangeEvent<HTMLInputElement>) {
		const { name, checked } = event.target;
		dispatch(setJapaneseOrganisationToEdit({ ...organisationToEdit, [name]: checked }));
	};

	function handleDescriptionChange(value: string) {
		dispatch(setJapaneseOrganisationToEdit({ ...organisationToEdit, description: value }));
	};

	function handleImageSelect(file: File) {
		handleImageRemove();
		setPendingImage({
			file,
			previewUrl: URL.createObjectURL(file),
		});
	};

	// Сначала отменяет выбранный файл, повторное нажатие убирает и сохранённую картинку
	function handleImageRemove() {
		if (pendingImage) {
			URL.revokeObjectURL(pendingImage.previewUrl);
			setPendingImage(undefined);
			return;
		}
		dispatch(setJapaneseOrganisationToEdit({ ...organisationToEdit, image: '' }));
	};

	// Картинка загружается только при сохранении. Имя берётся из файла,
	// бэк транслитерирует и не перезаписывает существующие. Старую удаляет бэкенд при сохранении записи
	async function getOrganisationWithUploadedImage(token: string): Promise<JapaneseOrganisation> {
		let organisation = organisationToEdit;

		if (pendingImage) {
			const { filename } = await api.uploads.uploadImage(token, section, pendingImage.file);
			organisation = { ...organisation, image: filename };
			dispatch(setJapaneseOrganisationToEdit(organisation));
			handleImageRemove();
		}

		return organisation;
	};

	async function handleCreateOrganisation() {
		setIsFormDisabled(true);
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (token) {
			try {
				const response = await api.japaneseOrganisations.createJapaneseOrganisation(token, section, await getOrganisationWithUploadedImage(token));
				dispatch(setJapaneseOrganisations([...organisationsList, response]));
				dispatch(clearJapaneseOrganisationForm());
				setSaveMessage('Запись создана');
			}
			catch (error) {
				setSaveMessage(getErrorMessage(error));
			}
			finally {
				setIsFormDisabled(false);
			}
		}
	};

	async function handleUpdateOrganisation() {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		setIsFormDisabled(true);
		try {
			const response = await api.japaneseOrganisations.updateJapaneseOrganisation(token, section, await getOrganisationWithUploadedImage(token), initialId.current);
			// id могли сменить, поэтому заменяем запись по прежнему id
			dispatch(setJapaneseOrganisations(organisationsList.map(item => item.id !== initialId.current
				? item
				: response)));
			setSaveMessage('Данные обновлены');
		}
		catch (error) {
			setSaveMessage(getErrorMessage(error));
		}
		finally {
			setIsFormDisabled(false);
		}
	};

	async function handleDeleteOrganisation() {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		setIsFormDisabled(true);
		try {
			const response = await api.japaneseOrganisations.deleteJapaneseOrganisation(token, section, organisationToEdit.id);
			dispatch(setJapaneseOrganisations(organisationsList.filter(item => item.id !== response.id)));
			dispatch(clearJapaneseOrganisationForm());
		}
		catch (error) {
			setSaveMessage(getErrorMessage(error));
		}
		finally {
			setIsFormDisabled(false);
		}
	};

	useEffect(() => {
		if (saveMessage) {
			setTimeout(setSaveMessage, 3000, '');
		}
	}, [saveMessage]);

	function getImagePreviewSrc() {
		return pendingImage?.previewUrl
			?? (image
				? `${PATHS.STATIC_URL}/${section}/${image}`
				: undefined);
	};

	return (
		<form className="form" inert={ isFormDisabled }>
			<fieldset className="form__fieldset">
				<legend>
					{ !isExistingOrganisationEdited
						? 'Добавить запись'
						: 'Редактировать запись' }
				</legend>

				<div className="form__grid">
					<div className="form__row form__row-4">
						<span>id</span>
						<input
							className="input"
							type="text"
							name="id"
							placeholder="латиницей, например nitten"
							value={ id }
							onChange={ handleChange }
						/>
					</div>

					<div className="form__row form__row-4">
						<span>название</span>
						<input
							className="input"
							type="text"
							name="title"
							placeholder="название"
							value={ title }
							onChange={ handleChange }
						/>
					</div>

					<div className="form__row form__row-4">
						<span>название на японском</span>
						<input
							className="input"
							type="text"
							name="kanji"
							placeholder="иероглифы"
							value={ kanji }
							onChange={ handleChange }
						/>
					</div>

					<div className="form__row form__row-4">
						<span>Показать на сайте</span>
						<label className={ `checkbox-label ${showArticle ? 'checkbox-label--checked' : ''} ` }>
							<input
								className="checkbox-input"
								type="checkbox"
								checked={ showArticle }
								name="showArticle"
								onChange={ handleCheckbox }
							/>
						</label>
					</div>

					<ImageDropzone
						label="картинка"
						rowClassName="form__row-4"
						previewSrc={ getImagePreviewSrc() }
						filename={ pendingImage?.file.name ?? image }
						mimeTypes={ IMAGE_MIME_TYPES }
						hint={ pendingImage ? 'Загрузится при сохранении' : undefined }
						onSelect={ handleImageSelect }
						onRemove={ handleImageRemove }
					/>

					<div className="form__row form__row-12">
						<span>описание</span>
						<RichTextEditor
							value={ description }
							placeholder="текст записи"
							onChange={ handleDescriptionChange }
						/>
					</div>
				</div>
			</fieldset>

			<div className="form__row form__row-12 form__row-12--inline">
				<span className="form__request-status">{ saveMessage }</span>
				{ !isExistingOrganisationEdited && (
					<>
						<Button title="Очистить" action={ () => dispatch(clearJapaneseOrganisationForm()) } />
						<Button title="Создать" action={ handleCreateOrganisation } />
					</>
				) }

				{ isExistingOrganisationEdited && (
					<>
						{ showConfirmation
							? (
								<>
									<span>Точно удалить запись?</span>
									<Button title="Да" action={ handleDeleteOrganisation } />
									<Button title="Нет" action={ () => setShowConfirmation(false) } />
								</>
							)
							: (
								<>
									<Button title="Обновить" action={ handleUpdateOrganisation } />
									<Button title="Удалить" action={ () => setShowConfirmation(true) } />
								</>
							) }
					</>
				) }
			</div>
		</form>
	);
}
