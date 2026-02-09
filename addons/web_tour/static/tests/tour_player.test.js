import { test, destroy, expect } from "@odoo/hoot";
import { waitFor } from "@odoo/hoot-dom";
import { TourPlayer } from "@web_tour/js/tour_player/tour_player";
import {
    mountWithCleanup,
    contains,
} from "@web/../tests/web_test_helpers";
import { WebClient } from "@web/webclient/webclient";

test("Tour Player", async () => {
    await mountWithCleanup(WebClient)
    await mountWithCleanup(`<div>
            <button class="o_button">Click me</button>
            <input type="text" class="o_input"/>
        </div>`, { noMainContainer: true });
    const tourPlayer = await mountWithCleanup(TourPlayer, {
        noMainContainer: true,
        props: {
            tour: {
                name: "discuss_tour",
                steps: [
                    {
                        trigger: ".o_button",
                        run: "click",
                    },
                    {
                        trigger: ".o_input",
                        run: "edit plop",
                    },
                    {
                        trigger: ".o_input",
                        run: "edit plop 2",
                    },
                    {
                        trigger: ".o_input",
                        run: "edit plop 3",
                    },
                    {
                        trigger: ".o_input",
                        run: "edit plop 4",
                    },
                    {
                        trigger: ".o_input",
                        run: "edit plop 5",
                    },
                ]
            },
            onClose: () => destroy(tourPlayer),
        }
    });

    await waitFor(".o_tour_player");
    await waitFor(".o_tour_trigger");
    expect(".o_tour_pointer_content").toHaveText("click");

    await contains(".o_tour_player_play").click();

    expect(".o_tour_player").toHaveCount(1);
    expect(".o_tour_trigger").toHaveCount(1);
    expect(".o_tour_pointer_content").toHaveText("edit plop");

    await contains(".o_tour_player_play").click();

    expect(".o_input").toHaveValue("plop");
    expect(".o_tour_player").toHaveCount(0);
    expect(".o_tour_trigger").toHaveCount(0);
})
