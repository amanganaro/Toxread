package insilico.readacross.controller;

import insilico.readacross.exception.RestOperationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

@Slf4j
public abstract class AbstractRestController {

    protected AbstractRestController() {}

    protected ResponseEntity<?> executeCommandOrFail(RestControllerCommand cmd) {
        try {
            return new ResponseEntity<>(cmd.get(), HttpStatus.OK);
        } catch (RestOperationException exception) {
            log.error(exception.getMessage());
            return exception.getResponseEntityError();
        }
        catch (Exception exception) {
            log.error(exception.getMessage());
            return new ResponseEntity<>(HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
