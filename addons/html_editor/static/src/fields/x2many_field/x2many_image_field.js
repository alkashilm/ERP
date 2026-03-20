import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { ImageField, imageField } from "@web/views/fields/image/image_field";
import { CustomMediaDialog } from "./custom_media_dialog";
import { createDataURL } from "@html_editor/utils/image_processing";

export class X2ManyImageField extends ImageField {
    static template = "html_editor.ImageField";
    setup() {
        super.setup();
        this.orm = useService("orm");
        this.dialog = useService("dialog");
    }

    /**
     * New method and a new edit button is introduced here to overwrite,
     * standard behavior of opening file input box in order to update a record.
     */
    onFileEdit(ev) {
        const isVideo = this.props.record.data.video_url;
        let mediaEl;
        if (isVideo) {
            mediaEl = document.createElement("img");
            mediaEl.dataset.src = this.props.record.data.video_url;
        }
        this.dialog.add(CustomMediaDialog, {
            visibleTabs: ["IMAGES", "VIDEOS"],
            media: mediaEl,
            activeTab: isVideo ? "VIDEOS" : "IMAGES",
            save: (el) => {}, // Simple rebound to fake its execution
            imageSave: this.onImageSave.bind(this),
            videoSave: this.onVideoSave.bind(this),
        });
    }

    async onImageSave(attachment) {
        const attachmentRecord = await this.orm.searchRead(
            "ir.attachment",
            [["id", "=", attachment[0].id]],
            ["id", "raw", "name"],
            {}
        );
        if (!attachmentRecord[0].raw) {
            // URL type attachments are mostly demo records which don't have any ir.attachment raw
            // TODO: make it work with URL type attachments
            return this.notification.add(
                `Cannot add URL type attachment "${attachmentRecord[0].name}". Please try to reupload this image.`,
                {
                    type: "warning",
                }
            );
        }
        await this.props.record.update({
            [this.props.name]: attachmentRecord[0].raw,
            name: attachmentRecord[0].name,
        });
    }

    async onVideoSave(videosInfo) {
        const videoInfo = videosInfo[0];
        let image1920B64Value = null;
        if (videoInfo?.thumbnailUrl) {
            const blob = await fetch(videoInfo.thumbnailUrl).then((res) => res.blob());
            image1920B64Value = await createDataURL(blob);
        }

        await this.props.record.update({
            name: videoInfo.platform + " - [Video]",
            video_url: videoInfo.embedUrl,
            image_1920: image1920B64Value,
        });
    }

    onFileRemove() {
        const parentRecord = this.props.record._parentRecord.data;
        parentRecord[this.env.parentField].delete(this.props.record);
    }
}

export const x2ManyImageField = {
    ...imageField,
    component: X2ManyImageField,
};

registry.category("fields").add("x2_many_image", x2ManyImageField);
