/*
 * Copyright 2022-2024 BG Information Systems Ltd
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License. 
 */

import { useEffect } from 'react';

/**
 * 
 * @param {Integer} x corodinate of top left of context menu
 * @param {Intger} y  corodinate of top left of context menu
 * @param {Function} onClose callback to close context menu
 * @returns {HTMLElement}
 */
function ContextMenu({ x, y, children, onClose }) {

    function closeMenu() {
        onClose();
    }

    useEffect(() => {
        function handleClick() {
            closeMenu();
        }

        function handleAuxclick() {
            closeMenu();
        }

        function handleKeyDown(event) {
            if (event.key === "Escape") closeMenu();
        }

        window.addEventListener("click", handleClick);
        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("auxclick", handleAuxclick);

        return () => {
            window.removeEventListener("click", handleClick);
            window.removeEventListener("auxclick", handleAuxclick);
            window.removeEventListener("keydown", handleKeyDown);
        };
    });

    return (
        <menu className='context-menu' style={{left: x, top: y}} >
            {children}
        </menu>
    );
}

export default ContextMenu;